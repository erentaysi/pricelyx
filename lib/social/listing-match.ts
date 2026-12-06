/**
 * İki mağaza linkinin aynı ürünü gösterdiğine dair sıkı kanıt (sosyal medya "fiyat farkı" listesi için).
 *
 * Eşleştirme bazen benzer ürünleri birleştiriyor (RTX 5070 Ti ↔ RTX 5090 dizüstü, "1 Million Black set" ↔
 * "Million Gold Elixir"). En büyük fiyat farkı listesi tam da bu hataları öne çıkarır. Burada yalnızca
 * iki linkte de aynı model kodu geçen ve birinde olup diğerinde olmayan model kodu bulunmayan çiftler kabul edilir.
 * Model kodu: hem harf hem rakam içeren, en az 4 karakterlik parça (nf0a8e02jk31, g920, 14900hx, 5070ti).
 * 6+ ardışık rakam içeren parçalar mağazanın kendi ürün numarasıdır, sayılmaz.
 */

function slugOf(url: string): string {
  let path = url;
  try { path = new URL(url).pathname; } catch { /* düz metin */ }
  return decodeURIComponent(path).toLowerCase()
    .replace(/\.(html?|aspx|php)$/, '')
    .replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
}

export function modelCodes(url: string): string[] {
  const tokens = slugOf(url).split(/[^a-z0-9]+/).filter(Boolean);
  const codes = tokens.filter((t) => t.length >= 4 && /[a-z]/.test(t) && /\d/.test(t) && !/\d{6,}/.test(t));
  return Array.from(new Set(codes));
}

/** Ayraçsız birleşik metin: "g920-1490" ile "g9201490" aynı sayılsın diye kodlar bunun içinde aranır. */
const compact = (url: string) => slugOf(url).replace(/[^a-z0-9]/g, '');

export function sameListing(urlA: string, urlB: string): boolean {
  const a = modelCodes(urlA);
  const b = modelCodes(urlB);
  if (!a.length || !b.length) return false;
  const ca = compact(urlA);
  const cb = compact(urlB);
  const shared = a.some((c) => cb.includes(c)) || b.some((c) => ca.includes(c));
  if (!shared) return false;
  return a.every((c) => cb.includes(c)) && b.every((c) => ca.includes(c));
}
