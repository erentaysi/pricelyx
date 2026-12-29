import { supabase } from '@/lib/supabase';
import { applySearchTokens, foldTr } from '@/lib/search';
import { isAccessoryTitle } from '@/lib/matching/product-matching';
import { variantOf } from '@/lib/variants';
import { isPriceStale, STALE_PRICE_THRESHOLD_DAYS } from '@/lib/price-utils';

const CARD_FIELDS = `id, title, slug, image_url, category_id, brand_id, store_count, best_price,
  brands (name),
  product_prices!inner (price, original_price, vendor_id, product_url, in_stock, last_updated_at, updated_at, vendors(id, name, blocked_since))`;

// Ürünün ne olduğunu söylemeyen kelimeler: yalnız bunlar ortaksa iki ürün benzer sayılmaz.
const FILLER = new Set(('ve ile icin the and for adet li lu lik luk set seti paket orijinal yeni uyumlu ozellikli garantili turkiye resmi ' +
  'ithalatci distributor kadin erkek unisex cocuk model serisi pro plus max mini renk renkli cok uzay grisi mavisi yesili pembesi').split(' '));
const SHORT = new Set(['el', 'su', 'ev']); // "El Kremi", "Su Isıtıcısı": iki harfli ama türü söyler

/** Üründe ne olduğunu anlatan kelimeler, sırasıyla: marka, renk, ölçü, sayı ve dolgu kelimeleri atılır. */
export function kindWords(title: string, brand?: string | null): string[] {
  const own = new Set(foldTr(brand || '').split(/[^a-z0-9]+/));
  // Parantez içi ve " - " / "|" sonrası çoğunlukla garanti ya da renk notudur
  const full = String(title || '').replace(/\([^)]*\)?/g, ' ');
  const read = (text: string) => Array.from(new Set(variantOf(`x ${text}`).key.split(' ').slice(1)
    .filter((w) => (w.length >= 3 || SHORT.has(w)) && !/\d/.test(w) && !own.has(w) && !FILLER.has(w))));
  const head = read(full.split(/\s[-–|]\s|\|/)[0]);
  return head.length >= 2 ? head : read(full); // "baby me - Mini Bebek Bezi": çizgiden önce yalnız marka var
}

type Item = { id: string; title: string; brand_id?: number | null; best_price?: number | string | null; store_count?: number | null };

/**
 * Adaylardan gerçekten benzeyenler, en benzerden aza. Türkçe adda ürünün türü sondadır ("... Dikey Süpürge"):
 * "... Kremi", "... Takımı" gibi tamlamada önceki kelime de tutmalıdır (el kremi yerine saç kremi önerilmez).
 * Türü tutan ya da aynı markadan olup en az iki kelimesi ortak olan alınır. Fiyatı çok farklı olan (parça, set) alınmaz.
 */
export function rankAlternatives<T extends Item>(product: Item, brand: string | null, candidates: T[], price: number, limit = 5): T[] {
  const mine = kindWords(product.title, brand);
  const kind = mine[mine.length - 1];
  if (!kind) return [];
  const needed = mine.slice(/[iu]$/.test(kind) ? -2 : -1);
  const accessory = isAccessoryTitle(product.title);
  const seen = new Set([product.id]);
  const scored: { item: T; score: number }[] = [];
  for (const item of candidates) {
    if (seen.has(item.id) || isAccessoryTitle(item.title) !== accessory) continue;
    seen.add(item.id);
    const other = Number(item.best_price);
    if (!(other > 0) || (price > 0 && (other > price * 2.5 || other < price * 0.4))) continue;
    const words = new Set(kindWords(item.title, brand));
    const shared = mine.filter((w) => words.has(w)).length;
    const sameBrand = product.brand_id != null && item.brand_id === product.brand_id;
    const sameKind = needed.every((w) => words.has(w));
    if (!sameKind && !(sameBrand && shared >= 2)) continue;
    scored.push({ item, score: shared * 2 + (sameKind ? 2 : 0) + (sameBrand ? 1 : 0) + Math.min(item.store_count || 0, 4) * 0.25 });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.item);
}

/** Alınamayan (tükenmiş ya da güncel fiyatı olmayan) ürünün yerine şu an stokta olan benzerleri. Bulunamazsa boş. */
export async function alternativesFor(
  product: { id: string; title: string; category_id: number | null; brand_id: number | null },
  brand: string | null,
  price: number,
): Promise<any[]> {
  const words = kindWords(product.title, brand);
  if (product.category_id == null || !words.length) return [];
  const since = new Date(Date.now() - STALE_PRICE_THRESHOLD_DAYS * 86_400_000).toISOString();
  // İki adım: önce fiyat tablosuna dokunmadan adaylar, sonra yalnız seçilenlerin fiyatları. Tek sorguda sıralamadan önce
  // kategorideki bütün adayların fiyatları okunuyordu: sorgu ~1 sn sürüp veritabanını doldurdu, sayfalar 504 verdi (29 Aralık 2026).
  const base = () => {
    let q = supabase.from('products').select('id, title, brand_id, best_price, store_count')
      .eq('category_id', product.category_id).is('canonical_id', null).neq('id', product.id).gt('store_count', 0)
      .not('best_price', 'is', null).not('slug', 'is', null).not('image_url', 'is', null);
    if (price > 0) q = q.gte('best_price', price * 0.4).lte('best_price', price * 2.5);
    return q;
  };
  const byWords = (tokens: string[]) => applySearchTokens(base(), tokens).order('store_count', { ascending: false }).order('id').limit(40);
  const results = await Promise.all([
    byWords(words.slice(-1)),
    words.length > 1 ? byWords(words.slice(-2)) : null,
    product.brand_id != null ? base().eq('brand_id', product.brand_id).order('store_count', { ascending: false }).order('id').limit(60) : null,
  ]);
  const ranked = rankAlternatives({ ...product }, brand, results.flatMap((r): Item[] => r?.data || []), price, 20);
  if (!ranked.length) return [];
  const { data } = await supabase.from('products').select(CARD_FIELDS).in('id', ranked.map((r) => r.id))
    .neq('product_prices.product_url', '').eq('product_prices.in_stock', true).gte('product_prices.last_updated_at', since);
  const cards = new Map((data || []).map((p: any) => [p.id, { ...p, product_prices: p.product_prices.filter((x: any) => !isPriceStale(x)) }]));
  return ranked.map((r) => cards.get(r.id)).filter((p) => p && p.product_prices.length > 0).slice(0, 5);
}
