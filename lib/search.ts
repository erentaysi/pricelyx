// Arama metnini veritabanındaki products.search_norm ile aynı biçime getirir
// (bkz. supabase/migrations/20261211010000_search_norm.sql, piinti_fold / piinti_search_norm).

const FROM = 'İIıŞşÇçĞğÖöÜüÂâÎîÛûÉéÈèÁáÀà';
const TO = 'iiissccggoouuaaiiuueeeeaaaa';

export function foldTr(s: string): string {
  let out = '';
  for (const ch of s) {
    const i = FROM.indexOf(ch);
    out += i >= 0 ? TO[i] : ch;
  }
  return out.toLowerCase();
}

/** Aranacak kelimeler: Türkçe karakterden bağımsız, yalnız harf/rakam, en çok 6 kelime. */
export function searchTokens(q: string): string[] {
  const words = foldTr(q).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  return Array.from(new Set(words)).slice(0, 6);
}

/** 8-14 haneli sayı: barkod (EAN-8, UPC-A, EAN-13, GTIN-14). */
export function asBarcode(q: string | undefined): string | null {
  const s = (q || '').replace(/[\s-]/g, '');
  return /^\d{8,14}$/.test(s) ? s : null;
}

/**
 * Kelimeleri sorguya ekler. Düz kelime ("utu", "128") yalnız kelime başında eşleşir: "utu" "Futura"yı bulmaz.
 * Harf ve rakam karışık model kodu ("wh1000xm5") her yerde aranır; noktalamasız biçim de search_norm'da durur.
 * Kelimeler yalnız a-z0-9 içerir (searchTokens), bu yüzden düzenli ifadeye güvenle konur.
 * ordered: kelimeler yazıldığı sırada. "dst 7510", "wh 1000 xm5" gibi aralıklı yazılan kod, bitişik yazılanı da bulur.
 */
export function applySearchTokens<Q extends { ilike: Function; filter: Function }>(query: Q, tokens: string[], ordered = false): Q {
  let q: any = query;
  for (const f of tokenFilters(tokens, ordered)) q = f.like ? q.ilike('search_norm', f.like) : q.filter('search_norm', 'imatch', f.regex);
  return q;
}

/** Her kelimenin search_norm koşulu: düzenli ifade ya da ilike kalıbı (search_products fonksiyonu da bunları alır). */
export function tokenFilters(tokens: string[], ordered = false): { regex?: string; like?: string }[] {
  return tokens.map((t, i) => {
    const prev = ordered ? tokens[i - 1] : undefined;
    // Önceki kelimeyle sınırı harf/rakam geçişi: "dst|7510", "1000|xm5"
    const joined = prev && /[a-z]$/.test(prev) !== /^[a-z]/.test(t) ? `|${prev}${t}` : '';
    // 3 harften kısa kod ("s8") her yerde aranırsa dizin işe yaramaz ve sorgu zaman aşımına düşer: kelime başında aranır.
    const code = /[a-z]/.test(t) && /\d/.test(t) && t.length > 3;
    return code ? { like: `%${t}%` } : { regex: `\\m${t}${joined}` };
  });
}

type RankRow = { store_count?: number | null; best_price?: number | string | null; created_at?: string | null };

/** Bu kadardan az eşleşme sırasız çekilip burada sıralanır (PostgREST da bir seferde en çok 1000 satır verir). */
export const RANK_LIMIT = 1000;

/**
 * Liste sıralamasının aynısı (recommended: çok mağaza, ucuz, yeni; fiyatsızlar kendi grubunun sonunda).
 * Az eşleşmeli aramada sıralamayı veritabanından istemek bütün ürünleri gezdirip 3 sn sınırına takılıyordu ("ps5", "nayk").
 */
export function rankRows<T extends RankRow>(rows: T[], sort = 'recommended'): T[] {
  const price = (r: T) => (r.best_price == null ? Infinity : Number(r.best_price));
  const cmp = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);
  return [...rows].sort((a, b) => {
    if (sort === 'price_asc') return cmp(price(a), price(b));
    if (sort === 'price_desc') return cmp(price(b), price(a));
    return cmp(b.store_count ?? 0, a.store_count ?? 0) || cmp(price(a), price(b))
      || cmp(Date.parse(b.created_at || '') || 0, Date.parse(a.created_at || '') || 0);
  });
}
