// Fiyat düşüşü ve "en düşük fiyat" yalnız aynı mağazanın kendi geçmişiyle söylenir.
// 22 Ara 2026'ya kadar bütün mağazalar tek fiyat gibi karışıyordu: ucuz bir mağaza yeni eklenince
// "Son 7 günde %37 düştü" yazıyordu (Hepsiburada 27.198 ₺, sonra eklenen Trendyol 16.999 ₺).

/** Gerçek fiyat geçmişi bu tarihte başladı; öncesi karşılaştırmaya girmez. */
export const HISTORY_START = new Date('2026-12-03T00:00:00+03:00');
const DAY = 86_400_000;

export interface OwnOffer { vendor_id: number | string | null; product_id?: string | null; price: number }
export interface HistoryRow { vendor_id?: number | string | null; product_id?: string | null; price: number | string; recorded_at?: string; date?: string }

const at = (h: HistoryRow) => new Date(h.recorded_at || h.date || '').getTime();

/** Teklifin kendi geçmişi (aynı mağaza, birleşmiş kartta aynı ürün), eskiden yeniye. */
export function ownHistory<T extends HistoryRow>(history: T[] | null | undefined, offer: OwnOffer | null | undefined): T[] {
  if (!offer || offer.vendor_id == null) return [];
  return (history || [])
    .filter((h) => String(h.vendor_id) === String(offer.vendor_id)
      && (!h.product_id || !offer.product_id || h.product_id === offer.product_id)
      && Number(h.price) > 0 && at(h) >= HISTORY_START.getTime())
    .sort((a, b) => at(a) - at(b));
}

export interface PriceBadgeData {
  /** Mağaza kendi fiyatını son 7 günde indirdi */
  drop: { percent: number; amount: number } | null;
  /** Mağazanın takip edilen dönemdeki en düşük fiyatı (dönemde gerçekten daha pahalıya satmışsa) */
  lowest: { days: number; savings: number } | null;
}

/** Geçmişe yalnız fiyat değişince kayıt düşer: pencerenin başındaki fiyat, ondan önceki son kayıttır. */
function windowPrices(own: HistoryRow[], since: number): number[] {
  const before = own.filter((h) => at(h) <= since).slice(-1);
  return [...before, ...own.filter((h) => at(h) > since)].map((h) => Number(h.price));
}

export function priceBadges(offer: OwnOffer | null | undefined, history: HistoryRow[], now: Date = new Date()): PriceBadgeData {
  const own = ownHistory(history, offer);
  if (!offer || !(offer.price > 0) || own.length < 2) return { drop: null, lowest: null };

  const start = windowPrices(own, now.getTime() - 7 * DAY)[0] ?? 0;
  const amount = start - offer.price;
  const drop = amount >= 10 && amount >= start * 0.02 ? { percent: Math.round((amount / start) * 100), amount } : null;

  const days = Math.min(30, Math.floor((now.getTime() - at(own[0])) / DAY));
  const prices = windowPrices(own, now.getTime() - 30 * DAY);
  const savings = Math.max(...prices) - offer.price;
  const lowest = days >= 7 && offer.price <= Math.min(...prices) && savings >= 10 && savings >= offer.price * 0.02 ? { days, savings } : null;
  return { drop, lowest };
}
