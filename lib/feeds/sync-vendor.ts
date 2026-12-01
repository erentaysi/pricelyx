import type { SupabaseClient } from '@supabase/supabase-js';
import { upsertPriceAndHistory, parsePrice } from '@/lib/matching/price-writer';
import { matchOrCreateProduct, findMatchingProduct, cleanBarcode, type BrandRow } from '@/lib/matching/product-matching';
import { fetchSecureText, sanitizeText } from '@/lib/xml-security';
import {
  parseFeedXml,
  extractFeedItems,
  normalizeShopifyUrl,
  shopifyProductToItem,
  type FeedItem,
} from '@/lib/feeds/feed-formats';

export type SourceType = 'xml' | 'shopify';

export interface VendorRow {
  id: number;
  name: string;
  source_type: SourceType | null;
  xml_feed_url: string | null;
  store_url: string | null;
  sync_offset: number | null;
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
  status: 'success' | 'partial_error' | 'error' | 'skipped'; // skipped: Shopify 429, mağaza bugün atlandı
  error?: string;
}

const SHOPIFY_PAGE_LIMIT = 250;
const SHOPIFY_MAX_PAGES = 40; // 10.000 ürün
const XML_CONCURRENCY = 5;
// Shopify'a nazik ol: sayfalar arası 3 sn, ürün başına barkod isteği arası 1,5 sn, tek tek işlenir.
const SHOPIFY_PAGE_DELAY_MS = 3_000;
const SHOPIFY_ITEM_DELAY_MS = 1_500;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Shopify 429 verdi: yeniden denenmez, mağaza o gün atlanır (tekrar denemek engeli uzatır). */
export class RateLimitedError extends Error {
  constructor(url: string) {
    super(`Shopify 429 (rate limit): ${new URL(url).host} bugün atlandı, yarın kaldığı yerden devam edecek.`);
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

export async function loadVendorItems(vendor: VendorRow, deadline: number): Promise<{ format: string | null; items: FeedItem[] }> {
  if (vendor.source_type === 'shopify') {
    if (!vendor.store_url) throw new Error('Shopify mağaza adresi tanımlı değil.');
    return { format: 'shopify', items: await loadShopifyItems(vendor.store_url, deadline) };
  }
  if (!vendor.xml_feed_url) throw new Error('XML linki tanımlı değil.');
  const { format, items } = extractFeedItems(parseFeedXml(await fetchSecureText(vendor.xml_feed_url)));
  if (!format) throw new Error('Feed biçimi tanınmadı (desteklenen: Google Shopping, <products><product>).');
  return { format, items };
}

// Bu mağazanın daha önce eşleşmiş ürün linkleri → product_id. Bilinen ürünler yeniden eşleştirilmez.
async function knownUrls(supabase: SupabaseClient, vendorId: number): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('product_prices')
      .select('product_id, product_url')
      .eq('vendor_id', vendorId)
      .range(from, from + 999);
    if (error || !data || data.length === 0) break;
    for (const r of data) if (r.product_url) map.set(r.product_url, r.product_id);
    if (data.length < 1000) break;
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
    const { format, items } = opts.preloaded ?? (await loadVendorItems(vendor, deadline));
    result.format = format;
    result.total = items.length;
    if (items.length === 0) throw new Error('Feed içinde ürün bulunamadı.');

    const known = dryRun ? new Map<string, string>() : await knownUrls(supabase, vendor.id);
    const start = vendor.sync_offset && vendor.sync_offset < items.length ? vendor.sync_offset : 0;

    const handle = async (raw: FeedItem) => {
      const title = sanitizeText(raw.title);
      const price = parsePrice(raw.price);
      const url = sanitizeText(raw.url);
      if (!title || price === null || !url) { result.rejected++; return; }

      let productId = known.get(url) ?? null;
      if (productId) {
        result.matched++;
      } else {
        let barcode = cleanBarcode(raw.barcode);
        if (!barcode && vendor.source_type === 'shopify') barcode = cleanBarcode(await shopifyBarcode(raw));
        const input = {
          title,
          brand: raw.brand ? sanitizeText(raw.brand) : null,
          barcode,
          imageUrl: raw.image ? sanitizeText(raw.image) : null,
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
      }

      if (dryRun) { result.processed++; return; }
      const res = await upsertPriceAndHistory(supabase, productId!, vendor.id, price, url, raw.inStock, {
        originalPrice: raw.originalPrice,
        canonicalResolved: !known.has(url),
      });
      if (res.success) result.processed++; else result.rejected++;
    };

    const concurrency = vendor.source_type === 'shopify' ? 1 : XML_CONCURRENCY;
    let rateLimited: RateLimitedError | null = null;
    let i = start;
    for (; i < items.length; i += concurrency) {
      if (Date.now() > deadline) break;
      await Promise.all(items.slice(i, i + concurrency).map((it) => handle(it).catch((e) => {
        if (e instanceof RateLimitedError) rateLimited = e; else result.rejected++;
      })));
      if (rateLimited) break;
    }
    result.nextOffset = i < items.length ? i : 0;
    if (rateLimited) {
      result.status = 'skipped';
      result.error = (rateLimited as RateLimitedError).message;
      return result;
    }

    if (result.processed === 0) {
      result.status = 'error';
      result.error = 'Tüm ürünler reddedildi veya işlenemedi.';
    } else if (result.rejected > 0) {
      result.status = 'partial_error';
      result.error = `${result.rejected} ürün doğrulama veya eşleşme hatasından reddedildi.`;
    }
    if (result.nextOffset > 0) {
      result.error = [result.error, `Süre doldu: ${result.nextOffset}/${items.length} ürün işlendi, sonraki çalıştırmada devam edecek.`]
        .filter(Boolean).join(' ');
    }
  } catch (e: any) {
    result.status = e instanceof RateLimitedError ? 'skipped' : 'error';
    result.error = e?.message || String(e);
    result.nextOffset = vendor.sync_offset ?? 0; // liste okunamadı: sıra korunur
  }
  return result;
}
