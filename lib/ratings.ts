/**
 * Ürün puanı ve yorum sayısı için TEK karar noktası.
 *
 * products.rating / products.reviews_count değerlerinin kaynağı veritabanında tutulmuyor ve geçmişte
 * birden fazla script bu alanları uydurdu (git: 236fb05 → 4.8 + rastgele 100-599, e7f0c64 → 4.7 +
 * rastgele 80-679, 1d35919 → 4.9 + rastgele 120-919 ve 5.0/99; eski ingest → 4.5/150). Hangi değerin
 * gerçek olduğu ayırt edilemediği için hiçbir puan gösterilmez, yapısal veriye (aggregateRating) ve
 * AI/skor hesaplarına verilmez.
 *
 * Kaynağı kayıtlı puan geldiğinde (ör. veri hattı mağaza adıyla rating_source yazdığında) yalnızca bu
 * fonksiyon güncellenir; gösterim kaynağıyla birlikte yapılır: "Trendyol üzerinde 1.835 değerlendirme".
 */
export type VerifiedRating = {
  rating: number;
  reviewsCount: number;
  /** Puanın alındığı mağaza, ör. "Trendyol" */
  source: string;
};

export function getVerifiedRating(_product: {
  rating?: number | null;
  reviews_count?: number | null;
  rating_source?: string | null;
}): VerifiedRating | null {
  const { rating, reviews_count, rating_source } = _product;
  if (
    typeof rating_source === 'string' && rating_source.trim() !== '' &&
    typeof rating === 'number' && rating > 0 && rating <= 5 &&
    typeof reviews_count === 'number' && reviews_count > 0
  ) {
    return { rating, reviewsCount: reviews_count, source: rating_source.trim() };
  }
  return null;
}

/** "Trendyol üzerinde 1.835 değerlendirme" (ek uyumu hatası olmasın diye "'da/'de/'ta" yerine "üzerinde") */
export function formatRatingSource(r: VerifiedRating): string {
  return `${r.source} üzerinde ${r.reviewsCount.toLocaleString('tr-TR')} değerlendirme`;
}
