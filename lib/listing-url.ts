export type Current = { q?: string; cat?: string; brand?: string; sort?: string };

/** /urunler adresini mevcut filtrelerle kurar; sayfa her filtre değişiminde başa döner. */
export function listingUrl(cur: Current, change: Partial<Current> = {}) {
  const next = { ...cur, ...change };
  const p = new URLSearchParams();
  if (next.q) p.set("q", next.q);
  if (next.cat) p.set("cat", next.cat);
  if (next.brand) p.set("brand", next.brand);
  if (next.sort && next.sort !== "recommended") p.set("sort", next.sort);
  const qs = p.toString();
  return qs ? `/urunler?${qs}` : "/urunler";
}
