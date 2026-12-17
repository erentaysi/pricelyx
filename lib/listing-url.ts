export type Current = { q?: string; cat?: string; brand?: string; sort?: string; min?: string; max?: string; multi?: string; store?: string };

/** /urunler adresini mevcut filtrelerle kurar; sayfa her filtre değişiminde başa döner. */
export function listingUrl(cur: Current, change: Partial<Current> = {}) {
  const next = { ...cur, ...change };
  const p = new URLSearchParams();
  if (next.q) p.set("q", next.q);
  if (next.cat) p.set("cat", next.cat);
  if (next.brand) p.set("brand", next.brand);
  if (next.min) p.set("min_price", next.min);
  if (next.max) p.set("max_price", next.max);
  if (next.multi === "1" || next.multi === "3") p.set("multi", next.multi); // 1: 2+ mağaza, 3: 3+ mağaza
  if (next.store) p.set("store", next.store);
  if (next.sort && next.sort !== "recommended") p.set("sort", next.sort);
  const qs = p.toString();
  return qs ? `/urunler?${qs}` : "/urunler";
}

/** "1.500", "1500 TL" gibi girdileri tam sayı TL'ye çevirir; geçersizse undefined. */
export function parsePriceParam(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = parseInt(String(v).replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}
