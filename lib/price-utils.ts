/**
 * Fiyat tazelik kuralları ve yardımcı fonksiyonlar.
 * Tek sabit: STALE_PRICE_THRESHOLD_DAYS = 30.
 */

export const STALE_PRICE_THRESHOLD_DAYS = 30;

export interface PriceRecordLike {
  price?: number | string | null;
  last_updated_at?: string | null;
  updated_at?: string | null;
  [key: string]: any;
}

/**
 * Fiyatın en güncel tarihini döner.
 * last_updated_at ile updated_at'ten DAHA YENİ olanı seçer (biri boşsa dolu olanı, ikisi de boşsa null).
 */
export function priceDate(p: PriceRecordLike | null | undefined): Date | null {
  if (!p) return null;

  const d1 = p.last_updated_at ? new Date(p.last_updated_at) : null;
  const d2 = p.updated_at ? new Date(p.updated_at) : null;

  const validD1 = d1 && !isNaN(d1.getTime()) ? d1 : null;
  const validD2 = d2 && !isNaN(d2.getTime()) ? d2 : null;

  if (validD1 && validD2) {
    return validD1.getTime() >= validD2.getTime() ? validD1 : validD2;
  }
  return validD1 || validD2 || null;
}

/**
 * Fiyatın 30 günden eski (veya tarihsiz) olup olmadığını kontrol eder.
 * Tarih yoksa "eski" (stale = true) kabul edilir.
 */
export function isPriceStale(
  p: PriceRecordLike | null | undefined,
  thresholdDays: number = STALE_PRICE_THRESHOLD_DAYS
): boolean {
  const date = priceDate(p);
  if (!date) return true; // ikisi de boşsa veya geçersizse eski say

  const diffMs = Date.now() - date.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  // Amazon Gelir Ortaklığı kuralı: Amazon fiyatı en fazla 24 saatlik olabilir.
  if (isAmazonPrice(p)) return diffDays >= Math.min(thresholdDays, AMAZON_PRICE_MAX_AGE_DAYS);
  // Mağaza bizi engelliyor (vendors.blocked_since): fiyatı yenilenemiyor, 7 günden eskisi gösterilmez.
  if (p?.vendors?.blocked_since) return diffDays >= Math.min(thresholdDays, BLOCKED_VENDOR_MAX_AGE_DAYS);
  return diffDays >= thresholdDays;
}

/** Engellendiğimiz mağazanın fiyatı en fazla bu kadar günlük olabilir (SQL: refresh_product_offer ile aynı). */
export const BLOCKED_VENDOR_MAX_AGE_DAYS = 7;

export const AMAZON_PRICE_MAX_AGE_DAYS = 1;

/** Fiyat satırı Amazon'a mı ait? (mağaza adı ya da link) */
export function isAmazonPrice(p: PriceRecordLike | null | undefined): boolean {
  if (!p) return false;
  const name = String(p.vendors?.name ?? p.vendor_name ?? p.store ?? '');
  if (/amazon/i.test(name)) return true;
  const url = String(p.product_url ?? '');
  return /^https?:\/\/([a-z0-9-]+\.)*(amazon\.com\.tr|amzn\.to|amzn\.eu)(\/|$)/i.test(url);
}

/**
 * Aynı ilanın (aynı mağaza, aynı link) yalnız en yeni kaydını bırakır.
 * Birleştirilmiş kartların her birinde aynı ilanın eski fiyatı kalabiliyor; eski kayıt listede tekrar ve yanlış "en ucuz" üretir.
 */
export function latestPerListing<T extends PriceRecordLike>(rows: T[]): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = `${row.vendor_id}|${row.product_url}`;
    const prev = latest.get(key);
    if (!prev || (priceDate(row)?.getTime() ?? 0) > (priceDate(prev)?.getTime() ?? 0)) latest.set(key, row);
  }
  return Array.from(latest.values());
}

/**
 * "En ucuz" hesabına giren teklifler: stokta olmayanlar çıkarılır (alınamayan fiyat en ucuz sayılmaz).
 * Hiçbiri stokta değilse hepsi kalır. Stoğu bilinmeyen (null) teklif girer. SQL: refresh_product_offer ile aynı kural.
 */
export function buyableOffers<T extends PriceRecordLike>(rows: T[]): T[] {
  const buyable = rows.filter((r) => r.in_stock !== false);
  return buyable.length > 0 ? buyable : rows;
}

/** Amazon satırı ama fiyatı gösterilemiyor (24 saatten eski ya da bilinmiyor): "Fiyat Amazon'da" yazılır. */
export function isPriceHidden(p: PriceRecordLike): boolean {
  return isAmazonPrice(p) && (Boolean(p.isStale) || !(Number(p.price) > 0));
}

/** Sayfadaki sıra: güncel fiyatlar ucuzdan pahalıya, fiyatı gösterilemeyen Amazon, stokta olmayanlar, güncel olmayanlar. */
export function sortOffers<T extends PriceRecordLike>(rows: T[]): T[] {
  const group = (p: T) => (isPriceHidden(p) ? 1 : p.isStale ? 3 : p.in_stock === false ? 2 : 0);
  return [...rows].sort((a, b) => group(a) - group(b) || Number(a.price) - Number(b.price));
}

/** Listedeki mağaza sayısı: güncel fiyatı olanlar ve fiyatı yalnız kendi sitesinde görülen Amazon. Aynı mağaza bir kez sayılır. */
export function countStores(rows: PriceRecordLike[]): number {
  return new Set(rows.filter((p) => isPriceHidden(p) || (!p.isStale && Number(p.price) > 0))
    .map((p) => p.vendor_id ?? p.vendors?.name ?? p.product_url)).size;
}

/** Verilen tekliflerin hepsi "stokta yok" mu? Teklif yoksa ya da birinin stoğu bilinmiyorsa false. */
export function allSoldOut(rows: PriceRecordLike[]): boolean {
  return rows.length > 0 && rows.every((r) => r.in_stock === false);
}

/**
 * Fiyatın güncelleme tarihini Türkçe okunabilir formata çevirir.
 */
export function formatPriceDate(p: PriceRecordLike | null | undefined): string {
  const date = priceDate(p);
  if (!date) return 'Bilinmiyor';
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

/**
 * Kaç gün/saat önce güncellendiğine dair metin döner.
 */
export function getPriceTimeAgoText(p: PriceRecordLike | null | undefined): {
  timeAgoText: string;
  daysDiff: number;
  hoursDiff: number;
} {
  const date = priceDate(p);
  if (!date) {
    return { timeAgoText: 'Bilinmiyor', daysDiff: 9999, hoursDiff: 99999 };
  }
  const now = Date.now();
  const hoursDiff = Math.max(0, Math.floor((now - date.getTime()) / (1000 * 60 * 60)));
  const daysDiff = Math.floor(hoursDiff / 24);

  let timeAgoText = 'Bilinmiyor';
  if (hoursDiff < 1) {
    timeAgoText = 'Az önce';
  } else if (hoursDiff < 24) {
    timeAgoText = `${hoursDiff} saat önce`;
  } else {
    timeAgoText = `${daysDiff} gün önce`;
  }

  return { timeAgoText, daysDiff, hoursDiff };
}
