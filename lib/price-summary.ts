// Ürün sayfasındaki "Fiyat özeti": yalnız sayfadaki gerçek fiyatlardan hesaplanır, yorum ya da tahmin içermez.
// 13 Ara 2026'ya kadar bu kutuyu bir yapay zekâ modeli yazıyordu; puanı kendisi verdiği için kaldırıldı.

export interface SummaryOffer {
  vendorId: number | string;
  vendor: string;
  price: number;
  inStock: boolean | null;
  updatedAt: Date | null;
}
export interface SummaryHistoryPoint {
  vendorId: number | string;
  price: number;
  at: Date;
}

/** Gerçek fiyat geçmişi bu tarihte başladı; öncesi karşılaştırmaya girmez. */
const HISTORY_START = new Date('2026-12-03T00:00:00+03:00');
const DAY = 86_400_000;
const OLD_DAYS = 7;

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n)) + ' ₺';

/** Güncel fiyatı olan en az 2 mağaza yoksa boş döner (kutu gösterilmez). Mağaza başına tek teklif beklenir. */
export function priceSummary(offers: SummaryOffer[], history: SummaryHistoryPoint[], now: Date = new Date()): string[] {
  const sorted = offers.filter((o) => o.price > 0).sort((a, b) => a.price - b.price);
  if (sorted.length < 2) return [];
  const [best, next] = sorted;
  const lines: string[] = [];

  // Hiçbir mağazada yoksa "en ucuz" karşılaştırması yapılmaz
  if (sorted.every((o) => o.inStock === false)) {
    return [`${sorted.length} mağaza da bu ürünü stokta yok gösteriyor. Son görülen en düşük fiyat: ${best.vendor}, ${tl(best.price)}.`];
  }

  const diff = Math.round(next.price) - Math.round(best.price);
  if (diff < 1) {
    lines.push(`En düşük fiyat ${tl(best.price)}. ${best.vendor} ve ${next.vendor} aynı fiyatı veriyor.`);
  } else {
    const pct = Math.round((diff / next.price) * 100);
    lines.push(`${sorted.length} mağaza içinde en ucuzu ${best.vendor}: ${tl(best.price)}.`);
    lines.push(`Sonraki en ucuz mağaza ${next.vendor}: ${tl(next.price)}. Aradaki fark ${tl(diff)}${pct >= 1 ? ` (%${pct})` : ''}.`);
  }

  // Fiyat hareketi: en ucuz mağazanın kendi geçmişi. Süre son güncellemede biter, sonrasını bilmiyoruz.
  const first = history
    .filter((h) => String(h.vendorId) === String(best.vendorId) && h.price > 0 && h.at >= HISTORY_START && now.getTime() - h.at.getTime() <= 90 * DAY)
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  const days = first && best.updatedAt ? Math.floor((best.updatedAt.getTime() - first.at.getTime()) / DAY) : 0;
  if (first && days >= 3) {
    const pct = Math.round((Math.abs(best.price - first.price) / first.price) * 100);
    if (pct < 1) lines.push(`${best.vendor} fiyatı takip ettiğimiz ${days} günün başındakiyle aynı.`);
    else lines.push(`${best.vendor} fiyatı takip ettiğimiz ${days} günde %${pct} ${best.price < first.price ? 'düştü' : 'arttı'} (${tl(first.price)} → ${tl(best.price)}).`);
  }

  if (best.inStock === false) lines.push(`${best.vendor} bu ürünü stokta yok gösteriyor.`);

  const old = [best, next].filter((o) => o.updatedAt && now.getTime() - o.updatedAt.getTime() > OLD_DAYS * DAY);
  if (old.length) {
    const list = old.map((o) => `${o.vendor} ${Math.floor((now.getTime() - o.updatedAt!.getTime()) / DAY)} gün önce`).join(', ');
    lines.push(`Son güncelleme: ${list}. Almadan önce mağazadaki fiyatı kontrol et.`);
  }
  return lines;
}
