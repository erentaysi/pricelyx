// Kategori listelerinin sayfalanması. Amaç: her ürüne sitenin içinden birkaç tıkla ulaşılsın
// (Ahrefs, 14 Aralık 2026: taranan 5.136 adresin 4.942'sine hiçbir iç link gitmiyordu).

export const CATEGORY_PAGE_SIZE = 60;

/** Adresteki sayfa numarası. "02", "2.5", "-1", "abc" geçersizdir: aynı sayfa iki adreste açılmasın. */
export function parsePageParam(value: string): number | null {
  return /^[1-9]\d{0,4}$/.test(value) ? Number(value) : null;
}

export function pageCount(total: number, size = CATEGORY_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * "Sayfaya git" bağlantıları: bu onluğun sayfaları, bu yüzlüğün onlukları (1, 11, 21…) ve yüzlükler (1, 101, 201…).
 * Böylece 600 sayfalık kategoride bile her sayfa ilk sayfadan en çok 3 tık uzakta.
 */
export function jumpPages(page: number, totalPages: number): number[] {
  const out = new Set<number>([1, totalPages]);
  const ten = Math.floor((page - 1) / 10) * 10;
  const hundred = Math.floor((page - 1) / 100) * 100;
  for (let i = 1; i <= 10; i++) out.add(ten + i);
  for (let i = 0; i < 10; i++) out.add(hundred + i * 10 + 1);
  for (let p = 1; p <= totalPages; p += 100) out.add(p);
  return Array.from(out).filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
}
