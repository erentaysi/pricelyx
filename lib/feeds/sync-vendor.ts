import type { SupabaseClient } from '@supabase/supabase-js';
import { upsertPriceAndHistory, parsePrice, buildPriceRow, isUnchangedRecent, type PriceRow } from '@/lib/matching/price-writer';
import { matchOrCreateProduct, findMatchingProduct, cleanBarcode, attachBarcode, fingerprint, type BrandRow } from '@/lib/matching/product-matching';
import { fetchSecureText, openSecureStream, sanitizeText } from '@/lib/xml-security';
import { readGoogleFeedStream } from '@/lib/feeds/feed-stream';
import {
  parseFeedXml,
  extractFeedItems,
  normalizeShopifyUrl,
  shopifyProductToItem,
  type FeedItem,
} from '@/lib/feeds/feed-formats';
import { parseSitemap, productFromHtml, titleFromUrl } from '@/lib/feeds/jsonld';
import { casperTitle } from '@/lib/feeds/casper-title';
import { sharkNinjaTitle } from '@/lib/feeds/sharkninja-title';
import { samsungTitle } from '@/lib/feeds/samsung-title';
import { boschTitle, boschBrand } from '@/lib/feeds/bosch-title';
import { troyBrand } from '@/lib/feeds/troy-brand';
import { codesFromUrl } from '@/lib/feeds/sport-stores';
import { adaptStoreItem } from '@/lib/feeds/store-adapt';
import { healthStoreCategory } from '@/lib/categories/classify';
import { parseRobots, isAllowed, type Robots } from '@/lib/feeds/robots';

// sitemap: mağazanın sitemap'indeki ürün sayfaları, sayfadaki schema.org Product (JSON-LD) bilgisiyle okunur.
export type SourceType = 'xml' | 'shopify' | 'sitemap';

export interface VendorRow {
  id: number;
  name: string;
  source_type: SourceType | null;
  xml_feed_url: string | null;
  store_url: string | null;
  sync_offset: number | null;
  sitemap_filter?: string | null; // sitemap: hangi alt sitemap'ler / sayfalar (regex), boşsa hepsi
  default_category_id?: number | null; // başlıktan kategori çıkmazsa yeni ürüne verilir
  max_rounds?: number | null; // gece en fazla kaç tur (boşsa varsayılan)
}

export interface SyncResult {
  vendor: string;
  format: string | null;
  total: number;
  processed: number;
  matched: number; // mevcut bir ürüne bağlandı (barkod / model kodu / başlık ya da önceki eşleşme)
  created: number; // yeni ürün açıldı
  rejected: number;
  nextOffset: number; // 0 = feed bitti; >0 = süre doldu, sonraki çalıştırma buradan devam eder
  status: 'success' | 'partial_error' | 'error' | 'skipped'; // skipped: Shopify 429 ya da veritabanı zorlanıyor; mağaza bu tur atlandı
  error?: string;
}

const SHOPIFY_PAGE_LIMIT = 250;
const SHOPIFY_MAX_PAGES = 40; // 10.000 ürün
const XML_CONCURRENCY = 5;
// Shopify'a nazik ol: sayfalar arası 3 sn, ürün başına barkod isteği arası 1,5 sn, tek tek işlenir.
const SHOPIFY_PAGE_DELAY_MS = 3_000;
const SHOPIFY_ITEM_DELAY_MS = 1_500;

// Sitemap mağazaları: en fazla 3 sayfa aynı anda, her biri en az 1 sn (mağazaya saniyede ~1-2 istek;
// robots.txt'nin izin verdiği ürün sayfaları, açık kimlikle).
const SITEMAP_ITEM_DELAY_MS = 1_000;
const SITEMAP_CONCURRENCY = 3;
const SITEMAP_MAX_FILES = 60;
const SITEMAP_MAX_BYTES = 30 * 1024 * 1024; // IKEA'nın ürün listesi tek dosyada 13 MB (22 Aralık 2026)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Shopify 429 verdi: yeniden denenmez, mağaza o gün atlanır (tekrar denemek engeli uzatır). */
export class RateLimitedError extends Error {
  constructor(url: string) {
    super(`Mağaza istek sınırı (429/403): ${new URL(url).host} bugün atlandı, yarın kaldığı yerden devam edecek.`);
  }
}

/** Veritabanı zaman aşımı veriyor: üstüne gidilmez, mağaza bu tur atlanır (sonraki çalışmada kaldığı yerden). */
export class DbBusyError extends Error {
  constructor(detail: string) {
    super(`Veritabanı zorlanıyor, mağaza bu tur atlandı: ${detail}`);
  }
}
/** Ürün sayfası açılmadı (zaman aşımı, 5xx, bağlantı): sayfa elenmez, haftaya yeniden denenir. */
class PageUnavailableError extends Error {}
/** Mağaza üst üste cevap vermedi: üstüne gidilmez, bu tur atlanır. */
class StoreDownError extends Error {
  constructor(detail: string) {
    super(`Mağaza cevap vermiyor, bu tur atlandı: ${detail}`);
  }
}
const STORE_DOWN_LIMIT = 9; // üst üste bu kadar açılmayan sayfada tur durur
const DB_BUSY_RE = /timeout|timed out|fetch failed|connection|upstream|\b50[0234]\b/i;
const DB_BUSY_LIMIT = 10; // üst üste bu kadar zaman aşımında tur durur

// Ürün listesi: 429/403 (robot doğrulaması dahil) mağazanın reddidir, mağaza o gün atlanır.
async function fetchSitemap(url: string): Promise<string> {
  try {
    return await fetchSecureText(url, 0, SITEMAP_MAX_BYTES);
  } catch (e: any) {
    if (e?.status === 429 || e?.status === 403) throw new RateLimitedError(url);
    throw e;
  }
}

async function fetchShopify(url: string): Promise<string> {
  try {
    return await fetchSecureText(url);
  } catch (e: any) {
    if (e?.status === 429) throw new RateLimitedError(url);
    throw e;
  }
}

async function loadShopifyItems(storeUrl: string, deadline: number): Promise<FeedItem[]> {
  const base = normalizeShopifyUrl(storeUrl);
  const items: FeedItem[] = [];
  for (let page = 1; page <= SHOPIFY_MAX_PAGES; page++) {
    if (page > 1) await sleep(SHOPIFY_PAGE_DELAY_MS);
    if (Date.now() > deadline) throw new Error('Süre doldu: Shopify ürün listesi okunurken.');
    const body = await fetchShopify(`${base}/products.json?limit=${SHOPIFY_PAGE_LIMIT}&page=${page}`);
    let products: any[];
    try {
      products = JSON.parse(body).products;
    } catch {
      throw new Error('Shopify yanıtı okunamadı (mağaza Shopify değil ya da /products.json kapalı).');
    }
    if (!Array.isArray(products) || products.length === 0) break;
    for (const p of products) items.push(shopifyProductToItem(base, p));
    if (products.length < SHOPIFY_PAGE_LIMIT) break;
  }
  return items;
}

// /products.json barkodu her zaman vermez; yeni ürünlerde ürünün .js sayfasından tamamlanır.
// 429 RateLimitedError olarak yukarı çıkar (mağaza durur); diğer hatalarda barkodsuz devam edilir.
async function shopifyBarcode(item: FeedItem): Promise<string | null> {
  if (!item.url || !item.handle) return null;
  await sleep(SHOPIFY_ITEM_DELAY_MS);
  try {
    const js = JSON.parse(await fetchShopify(`${item.url}.js`));
    const v = (js.variants || []).find((x: any) => x.barcode && String(x.barcode).trim());
    return v ? String(v.barcode).trim() : null;
  } catch (e) {
    if (e instanceof RateLimitedError) throw e;
    return null;
  }
}

// Sitedeki ürünlerin model kodları (ör. fa608pp, wh1000xm5): sitemap'te bunları içeren linkler önce okunur.
async function catalogModelCodes(supabase: SupabaseClient): Promise<Set<string>> {
  const codes = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from('products').select('title').is('canonical_id', null).range(from, from + 999);
    if (!data?.length) break;
    for (const p of data) fingerprint({ title: p.title }).modelCodes.forEach((c) => codes.add(c));
    if (data.length < 1000) break;
  }
  return codes;
}

// Sitemap (index ise alt sitemap'leri) okunur; filtre index'te alt sitemap'lere, düz listede sayfa linklerine uygulanır.
// İkisi birden gerekirse "dosya filtresi || sayfa filtresi" yazılır.
async function loadSitemapUrls(sitemapUrl: string, filter: string | null | undefined, deadline: number): Promise<string[]> {
  const [first, second] = (filter || '').split(' || ');
  const re = first ? new RegExp(first, 'i') : null;
  const pageRe = second ? new RegExp(second, 'i') : null;
  const root = parseSitemap(await fetchSitemap(sitemapUrl));
  let pages: string[] = [];
  if (root.isIndex) {
    const files = root.locs.filter((u) => !re || re.test(u)).slice(0, SITEMAP_MAX_FILES);
    let lastError: unknown = null;
    for (const f of files) {
      if (Date.now() > deadline) throw new Error('Süre doldu: sitemap okunurken.');
      try { pages = pages.concat(parseSitemap(await fetchSitemap(f)).locs); } catch (e) { lastError = e; /* tek dosya okunamadı: diğerleriyle devam */ }
    }
    if (!pages.length && lastError) throw lastError;
  } else {
    pages = root.locs.filter((u) => !re || re.test(u));
  }
  const host = new URL(sitemapUrl).host;
  // www'li ve www'siz yazım aynı mağazadır (Gürgençler listesi www'siz, sayfaları www'li); Boyner'in listesi sitemap.boyner.com.tr'de
  const bare = (h: string) => h.replace(/^(www|sitemap)\./, '');
  const urls = Array.from(new Set(pages)).filter((u) => { try { return bare(new URL(u).host) === bare(host) && (!pageRe || pageRe.test(u)); } catch { return false; } });
  // Boş liste "0 ürün, başarılı" sayılmaz: Reebok, Lumberjack ve InStreet 22 Aralık'ta böyle sessizce boş kalmıştı.
  if (!urls.length) throw new Error('Sitemap boş: ürün linki bulunamadı.');
  return urls;
}

/**
 * Haftalık: sitemap indirilir, yeni linkler sıraya eklenir (var olanların durumu korunur).
 * Linkinde sitedeki bir ürünün model kodu geçenler priority 1 alır: önce onlar okunur (karşılaştırma), sonra diğerleri (yeni ürün).
 */
async function refreshSitemapQueue(supabase: SupabaseClient, vendor: VendorRow, deadline: number): Promise<number> {
  const urls = await loadSitemapUrls(vendor.store_url!, vendor.sitemap_filter, deadline);
  const codes = await catalogModelCodes(supabase);
  let added = 0;
  for (let i = 0; i < urls.length; i += 1000) {
    if (Date.now() > deadline) throw new Error('Süre doldu: sitemap sırası yazılırken (sonraki turda devam).');
    const rows = urls.slice(i, i + 1000).map((url) => ({
      vendor_id: vendor.id,
      url,
      priority: [...Array.from(fingerprint({ title: titleFromUrl(url) }).modelCodes), ...codesFromUrl(url)].some((c) => codes.has(c)) ? 1 : 0,
    }));
    const { error, count } = await supabase.from('sitemap_queue').upsert(rows, { onConflict: 'vendor_id,url', ignoreDuplicates: true, count: 'exact' });
    if (error) throw new Error(`Sitemap sırası yazılamadı: ${error.message}`);
    added += count ?? 0;
  }
  await supabase.from('vendors').update({ sitemap_refreshed_at: new Date().toISOString() }).eq('id', vendor.id);
  return added;
}

const SITEMAP_BATCH = 400; // bir turda okunabilecekten fazla; tur süresi dolunca kalanlar sırada bekler
const SITEMAP_RECHECK_DAYS = 7;
const SITEMAP_REFRESH_DAYS = 7;

// Sıradaki linkler: hiç okunmamış ya da 7 günden eski kontrol edilmiş; önce öncelikli olanlar.
async function nextSitemapBatch(supabase: SupabaseClient, vendorId: number): Promise<FeedItem[]> {
  const stale = new Date(Date.now() - SITEMAP_RECHECK_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from('sitemap_queue')
    .select('url')
    .eq('vendor_id', vendorId)
    .gte('priority', 0)
    .or(`last_checked_at.is.null,last_checked_at.lt.${stale}`)
    .order('priority', { ascending: false })
    .order('last_checked_at', { ascending: true, nullsFirst: true })
    .limit(SITEMAP_BATCH);
  if (error) throw new Error(`Sitemap sırası okunamadı: ${error.message}`);
  return (data || []).map((r) => ({ id: null, title: null, price: null, originalPrice: null, url: r.url, barcode: null, brand: null, inStock: true, image: null }));
}

async function markSitemapUrl(supabase: SupabaseClient, vendorId: number, url: string, priority: number | null) {
  await supabase
    .from('sitemap_queue')
    .update({ last_checked_at: new Date().toISOString(), ...(priority === null ? {} : { priority }) })
    .eq('vendor_id', vendorId)
    .eq('url', url);
}

// Ürün sayfasını okuyup FeedItem'ı doldurur. Ürün sayfası değilse (Product/fiyat yok) null.
async function sitemapProduct(item: FeedItem, delayMs: number): Promise<FeedItem | null> {
  if (!item.url) return null;
  const t0 = Date.now();
  try {
    const html = await fetchSecureText(item.url);
    await sleep(Math.max(0, delayMs - (Date.now() - t0))); // yavaş cevapta ek bekleme yok
    const product = productFromHtml(html, item.url);
    if (product?.title) product.title = [casperTitle, sharkNinjaTitle, samsungTitle, boschTitle].reduce((t, fix) => fix(t, item.url), product.title);
    if (product) product.brand = boschBrand(troyBrand(product.brand, product.title, item.url), item.url);
    return product && adaptStoreItem(product, html, item.url);
  } catch (e: any) {
    // 429/403: mağaza yavaşlamamızı ya da durmamızı istiyor → bugün bırakılır, ısrar edilmez
    if (e?.status === 429 || e?.status === 403) throw new RateLimitedError(item.url);
    if (e?.status === 404 || e?.status === 410) return null; // kaldırılmış: bir daha okunmaz
    throw new PageUnavailableError(e?.message || String(e));
  }
}

// Büyük feed (affiliate ağı, max_rounds tanımlı XML mağazası): günde bir kez akışla indirilir, varyantlar indirgenir,
// feed_cache'e yazılır; aynı geceki diğer turlar indirmeden önbellekten devam eder.
const FEED_CACHE_HOURS = 20;
const LARGE_FEED_CONCURRENCY = 10;
const FEED_CACHE_PART_SIZE = 2_000;

async function cachedLargeFeed(supabase: SupabaseClient, vendor: VendorRow, deadline: number): Promise<FeedItem[]> {
  const { data: cache } = await supabase.from('feed_cache').select('fetched_at, parts').eq('vendor_id', vendor.id).maybeSingle();
  if (cache && cache.parts && Date.now() - Date.parse(cache.fetched_at) < FEED_CACHE_HOURS * 3_600_000) {
    const cached: FeedItem[] = [];
    for (let p = 0; p < cache.parts; p++) {
      const { data: part } = await supabase.from('feed_cache_parts').select('items').eq('vendor_id', vendor.id).eq('part', p).maybeSingle();
      if (!part || !Array.isArray(part.items)) { cached.length = 0; break; }
      cached.push(...(part.items as FeedItem[]));
    }
    if (cached.length) return cached;
  }
  // Affiliate feed linki kişisel anahtar içerir: herkese açık vendors tablosunda değil, vendor_private'ta durur.
  const { data: priv } = await supabase.from('vendor_private').select('feed_url').eq('vendor_id', vendor.id).maybeSingle();
  const feedUrl = priv?.feed_url || vendor.xml_feed_url;
  if (!feedUrl) throw new Error('XML linki tanımlı değil.');
  const downloadDeadline = deadline - 20_000; // önbelleğe yazmaya pay
  const body = await openSecureStream(feedUrl, downloadDeadline - Date.now());
  const { rows, items } = await readGoogleFeedStream(body, { deadline: downloadDeadline });
  if (!items.length) throw new Error(`Feed içinde ürün bulunamadı (${rows} satır).`);
  // Parça parça yazılır: tek satırda büyük feed (Sporthink) veritabanının 8 sn sorgu sınırına takılıyordu.
  // Yazılamazsa bu tur yine eldeki ürünlerle devam eder; sonraki tur feed'i yeniden indirir.
  const parts = Math.ceil(items.length / FEED_CACHE_PART_SIZE);
  let cacheError = '';
  await supabase.from('feed_cache').upsert({ vendor_id: vendor.id, fetched_at: new Date().toISOString(), rows, items: [], parts: 0 });
  await supabase.from('feed_cache_parts').delete().eq('vendor_id', vendor.id);
  for (let p = 0; p < parts && !cacheError; p++) {
    const { error } = await supabase.from('feed_cache_parts').insert({
      vendor_id: vendor.id, part: p, items: items.slice(p * FEED_CACHE_PART_SIZE, (p + 1) * FEED_CACHE_PART_SIZE),
    });
    if (error) cacheError = error.message;
  }
  if (!cacheError) await supabase.from('feed_cache').update({ parts }).eq('vendor_id', vendor.id);
  else console.error(`Feed önbelleğe yazılamadı (${vendor.name}): ${cacheError}`);
  return items;
}

export async function loadVendorItems(vendor: VendorRow, deadline: number, supabase?: SupabaseClient): Promise<{ format: string | null; items: FeedItem[] }> {
  if (vendor.source_type === 'sitemap') {
    if (!vendor.store_url) throw new Error('Sitemap adresi tanımlı değil.');
    if (!supabase) {
      // Yalnızca deneme (admin mağaza ekleme): linkler okunur, sıra kullanılmaz
      const urls = await loadSitemapUrls(vendor.store_url, vendor.sitemap_filter, deadline);
      return { format: 'sitemap', items: urls.map((url) => ({ id: null, title: null, price: null, originalPrice: null, url, barcode: null, brand: null, inStock: true, image: null })) };
    }
    const { data: v } = await supabase.from('vendors').select('sitemap_refreshed_at').eq('id', vendor.id).maybeSingle();
    const last = v?.sitemap_refreshed_at ? Date.parse(v.sitemap_refreshed_at) : 0;
    if (Date.now() - last > SITEMAP_REFRESH_DAYS * 86_400_000) await refreshSitemapQueue(supabase, vendor, deadline);
    return { format: 'sitemap', items: await nextSitemapBatch(supabase, vendor.id) };
  }
  if (vendor.source_type === 'shopify') {
    if (!vendor.store_url) throw new Error('Shopify mağaza adresi tanımlı değil.');
    return { format: 'shopify', items: await loadShopifyItems(vendor.store_url, deadline) };
  }
  if (vendor.max_rounds != null && supabase) return { format: 'google_shopping', items: await cachedLargeFeed(supabase, vendor, deadline) };
  if (!vendor.xml_feed_url) throw new Error('XML linki tanımlı değil.');
  const { format, items } = extractFeedItems(parseFeedXml(await fetchSecureText(vendor.xml_feed_url)));
  if (!format) throw new Error('Feed biçimi tanınmadı (desteklenen: Google Shopping, <products><product>).');
  return { format, items };
}

type KnownRow = PriceRow & { product_id: string };

// Bu mağazanın daha önce eşleşmiş ürün linkleri → kayıtlı fiyat satırı. Bilinen ürünler yeniden eşleştirilmez.
// Okunamazsa hata verir: eksik listeyle devam etmek bütün ürünleri baştan aratıp zorlanan veritabanını çökertiyordu (2026-12-12).
async function knownUrls(supabase: SupabaseClient, vendorId: number): Promise<Map<string, KnownRow>> {
  const map = new Map<string, KnownRow>();
  // Sıra belirtilmezse sayfalar arasında güncellenen satırlar atlanabiliyor; atlanan link "yeni ürün" sanılıp ikinci sayfa
  // açıyordu (14 Aralık 2026: yalnız Troy'da 747 link). Son okunan ürün no'sundan devam edilir.
  let last = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const { data, error } = await supabase
      .from('product_prices')
      .select('product_id, price, original_price, product_url, in_stock, affiliate_url, shipping_info, updated_at')
      .eq('vendor_id', vendorId)
      .gt('product_id', last)
      .order('product_id')
      .limit(1000);
    if (error) throw new DbBusyError(`bilinen linkler okunamadı (${error.message})`);
    if (!data || data.length === 0) break;
    for (const r of data) if (r.product_url) map.set(r.product_url, r);
    if (data.length < 1000) break;
    last = data[data.length - 1].product_id;
  }
  return map;
}

/**
 * Tek bir mağazayı işler. Süre (deadline) dolarsa kaldığı sırayı döndürür; çağıran vendors.sync_offset'e yazar.
 * dryRun: hiçbir şey yazmaz, yalnızca mevcut ürünlerle kaç eşleşme olacağını sayar (test için).
 * preloaded: önceden okunmuş ürünler (test için; verilirse kaynak indirilmez).
 */
export async function syncVendor(
  supabase: SupabaseClient,
  vendor: VendorRow,
  opts: { deadline: number; brandsCache: BrandRow[]; dryRun?: boolean; preloaded?: { format: string | null; items: FeedItem[] } }
): Promise<SyncResult> {
  const { deadline, brandsCache, dryRun = false } = opts;
  const result: SyncResult = {
    vendor: vendor.name, format: null, total: 0, processed: 0, matched: 0, created: 0, rejected: 0,
    nextOffset: 0, status: 'success',
  };

  try {
    const { format, items } = opts.preloaded ?? (await loadVendorItems(vendor, deadline, supabase));
    result.format = format;
    result.total = items.length;
    if (items.length === 0 && vendor.source_type === 'sitemap') return result; // sıradaki her link güncel: yapılacak iş yok
    if (items.length === 0) throw new Error('Feed içinde ürün bulunamadı.');

    const known = dryRun ? new Map<string, KnownRow>() : await knownUrls(supabase, vendor.id);

    // Sitemap mağazası: robots.txt her turda okunur; izin vermediği sayfa okunmaz, Crawl-delay'e uyulur.
    let robots: Robots = { rules: [], crawlDelay: null };
    let pageDelay = SITEMAP_ITEM_DELAY_MS;
    let sitemapConcurrency = SITEMAP_CONCURRENCY;
    if (vendor.source_type === 'sitemap' && items.length && items[0].url) {
      const origin = new URL(items[0].url).origin;
      robots = parseRobots(await fetchSecureText(`${origin}/robots.txt`).catch(() => ''));
      if (robots.crawlDelay && robots.crawlDelay > 1) {
        pageDelay = robots.crawlDelay * 1000;
        sitemapConcurrency = 1;
      }
    }
    // Sitemap'te sıra veritabanında (sitemap_queue); her tur baştan, yalnızca sıradaki linkler gelir
    const start = vendor.source_type !== 'sitemap' && vendor.sync_offset && vendor.sync_offset < items.length ? vendor.sync_offset : 0;

    let dbFails = 0; // üst üste veritabanı zaman aşımı
    let pageFails = 0; // üst üste açılmayan ürün sayfası
    const noteDbError = (msg: string | undefined) => { if (DB_BUSY_RE.test(msg || '')) dbFails++; };
    let categoryIds: Promise<Map<string, number>> | null = null; // yalnız mağaza kategori söylerse, turda bir kez okunur
    const categoryId = async (slug: string) => {
      categoryIds ??= Promise.resolve(supabase.from('categories').select('id, slug')).then(({ data }) => new Map((data || []).map((c: any) => [c.slug, c.id])));
      return (await categoryIds).get(slug) ?? null;
    };
    const specsFilled = new Set<string>(); // aynı turda bir ürüne bir kez yazılır
    const handle = async (raw: FeedItem) => {
      const isSitemap = vendor.source_type === 'sitemap' && !dryRun;
      if (isSitemap) {
        if (!raw.url || !isAllowed(robots, raw.url)) { if (raw.url) await markSitemapUrl(supabase, vendor.id, raw.url, -1); return; }
        const page = await sitemapProduct(raw, pageDelay).catch(async (e) => {
          if (e instanceof PageUnavailableError) { pageFails++; await markSitemapUrl(supabase, vendor.id, raw.url!, null); }
          throw e;
        });
        pageFails = 0;
        if (!page) {
          // Fiyatı sitede duran ürünün sayfası kalkmış (mağaza kategoriye yönlendiriyor): "stokta yok" yazılır, haftaya bir kez
          // daha bakılır; o da boşsa elenir. Eskiden fiyat 30 gün "stokta" kalıyordu (24 Aralık 2026: yalnız Gratis'te 1.847 ürün).
          const gone = known.has(raw.url) && known.get(raw.url)!.in_stock !== false;
          if (gone) {
            const { error } = await supabase.from('product_prices').update({ in_stock: false }).eq('vendor_id', vendor.id).eq('product_url', raw.url);
            if (error) throw new Error(error.message); // işaretlenmedi: sayfa sırada kalır
          }
          await markSitemapUrl(supabase, vendor.id, raw.url, gone ? null : -1); // fiyatı yoksa ürün sayfası değildir: bir daha okunmaz
          return;
        }
        raw = page;
      }
      const title = sanitizeText(raw.title);
      const price = parsePrice(raw.price);
      const url = sanitizeText(raw.url);
      if (!title || price === null || !url) {
        result.rejected++;
        if (isSitemap && raw.url) await markSitemapUrl(supabase, vendor.id, raw.url, null);
        return;
      }

      const priceOpts = { originalPrice: raw.originalPrice, affiliateUrl: raw.affiliateUrl ? sanitizeText(raw.affiliateUrl) : null };
      const knownRow = known.get(url);
      // Fiyatı aynı ve son 20 saatte yazılmış: hiç istek atılmaz (günün ikinci turunda ürünlerin çoğu böyledir)
      if (!isSitemap && knownRow && isUnchangedRecent(knownRow, buildPriceRow(price, url, raw.inStock, priceOpts))) {
        result.matched++;
        result.processed++;
        return;
      }

      let productId = knownRow?.product_id ?? null;
      let queuePriority: number | null = null; // sitemap: 2 = var olan ürüne bağlandı (karşılaştırma), 0 = yeni ürün açtı
      if (productId) {
        result.matched++;
        // Sayfadan barkod artık okunabiliyor (2026-12-03): önce barkodsuz açılmış ürün, aynı barkodlu ürünle birleşir.
        if (isSitemap && !dryRun && raw.barcode) {
          const r = await attachBarcode(supabase, productId, raw.barcode, vendor.id);
          if (r === 'linked') queuePriority = 2;
        }
      } else {
        // Stokta olmayan, sitede henüz olmayan ürün için yeni kayıt açılmaz (karşılaştırmada işe yaramaz)
        if (raw.inStock === false && (vendor.source_type === 'xml' || isSitemap)) {
          if (isSitemap) await markSitemapUrl(supabase, vendor.id, url, null); // haftaya yeniden bakılır
          result.processed++;
          return;
        }
        let barcode = cleanBarcode(raw.barcode);
        if (!barcode && vendor.source_type === 'shopify') barcode = cleanBarcode(await shopifyBarcode(raw));
        // Vitamin mağazasının tişörtü, çantası ve kedi macunu "Sağlık Ürünleri"ne düşmesin
        const realSlug = !raw.categorySlug && vendor.default_category_id != null && vendor.default_category_id === await categoryId('saglik-urunleri')
          ? healthStoreCategory(title) : null;
        const storeCategory = raw.categorySlug || realSlug ? await categoryId((raw.categorySlug || realSlug)!) : null;
        const input = {
          title,
          brand: raw.brand ? sanitizeText(raw.brand) : null,
          barcode,
          barcodes: raw.barcodes,
          imageUrl: raw.image ? sanitizeText(raw.image).replace(/^\/\//, 'https://') : null, // Joker: "//www…" linki sitede açılmıyordu
          fallbackCategoryId: storeCategory ?? vendor.default_category_id ?? null,
          categoryId: raw.categoryForced || realSlug ? storeCategory : null,
          strict: raw.strictMatch,
          url, // donanım yalnız linkte yazıyorsa oradan okunur
        };
        if (dryRun) {
          const m = await findMatchingProduct(supabase, input, brandsCache);
          if (m) result.matched++; else result.created++;
          result.processed++;
          return;
        }
        const m = await matchOrCreateProduct(supabase, input, { brandsCache });
        productId = m.productId;
        if (m.created) result.created++; else result.matched++;
        queuePriority = m.created ? 0 : 2;
      }

      if (dryRun) { result.processed++; return; }
      // Kaynaktaki teknik özellikler (feed öznitelikleri / sayfadaki schema.org): ana üründe boşsa yazılır.
      // Bilinen linklerde veritabanı yükü olmasın diye her ürün haftada bir gün denenir (ürün no'suna göre).
      const specsDay = !known.has(url) || isSitemap || parseInt(productId!.slice(-2), 16) % 7 === new Date().getUTCDay();
      if (specsDay && raw.specs && Object.keys(raw.specs).length && !specsFilled.has(productId!)) {
        specsFilled.add(productId!);
        await supabase.rpc('piinti_fill_specs', { pid: productId, s: raw.specs }).then(() => {}, () => {});
      }
      const res = await upsertPriceAndHistory(supabase, productId!, vendor.id, price, url, raw.inStock, {
        ...priceOpts,
        shippingInfo: raw.shipping,
        canonicalResolved: !known.has(url),
      });
      if (res.success) { result.processed++; dbFails = 0; } else { result.rejected++; noteDbError(res.error); }
      if (isSitemap) await markSitemapUrl(supabase, vendor.id, url, queuePriority);
    };

    const concurrency = vendor.source_type === 'shopify' ? 1
      : vendor.source_type === 'sitemap' ? sitemapConcurrency
      : vendor.max_rounds != null ? LARGE_FEED_CONCURRENCY // büyük feed: yalnız bizim veritabanımıza yük, mağazaya istek yok
      : XML_CONCURRENCY;
    let stopped: RateLimitedError | DbBusyError | StoreDownError | null = null;
    let i = start;
    for (; i < items.length; i += concurrency) {
      if (Date.now() > deadline) break;
      await Promise.all(items.slice(i, i + concurrency).map((it) => handle(it).catch((e) => {
        if (e instanceof RateLimitedError) stopped = e;
        else { result.rejected++; if (!(e instanceof PageUnavailableError)) noteDbError(e?.message); }
      })));
      if (!stopped && dbFails >= DB_BUSY_LIMIT) stopped = new DbBusyError(`üst üste ${dbFails} zaman aşımı`);
      if (!stopped && pageFails >= STORE_DOWN_LIMIT) stopped = new StoreDownError(`üst üste ${pageFails} sayfa açılmadı`);
      if (stopped) break;
    }
    result.nextOffset = i < items.length ? i : 0;
    // Sitemap: sırada okunacak link kaldıysa (tur süresi doldu ya da parti doluydu) aynı gece bir sonraki tura geçilir
    if (vendor.source_type === 'sitemap') result.nextOffset = i < items.length || items.length >= SITEMAP_BATCH ? 1 : 0;
    if (stopped) {
      result.status = 'skipped';
      result.error = (stopped as Error).message;
      return result;
    }

    if (result.processed === 0) {
      result.status = 'error';
      result.error = 'Tüm ürünler reddedildi veya işlenemedi.';
    } else if (result.rejected > 0) {
      result.status = 'partial_error';
      result.error = `${result.rejected} ürün doğrulama veya eşleşme hatasından reddedildi.`;
    }
    if (result.nextOffset > 0 && vendor.source_type === 'sitemap') {
      result.error = [result.error, `Tur bitti: ${result.processed} ürün okundu, sıradaki linkler sonraki turda.`].filter(Boolean).join(' ');
    } else if (result.nextOffset > 0) {
      result.error = [result.error, `Süre doldu: ${result.nextOffset}/${items.length} ürün işlendi, sonraki çalıştırmada devam edecek.`]
        .filter(Boolean).join(' ');
    }
  } catch (e: any) {
    result.status = e instanceof RateLimitedError || e instanceof DbBusyError ? 'skipped' : 'error';
    result.error = e?.message || String(e);
    result.nextOffset = vendor.sync_offset ?? 0; // liste okunamadı: sıra korunur
    // Sitemap: sıra veritabanında; süre dolduysa (ör. haftalık liste yenileme) aynı gece sonraki turda devam
    if (vendor.source_type === 'sitemap' && result.status === 'error') result.nextOffset = /Süre doldu/.test(result.error || '') ? 1 : 0;
  }
  return result;
}
