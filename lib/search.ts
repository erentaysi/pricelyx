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
 */
export function applySearchTokens<Q extends { ilike: Function; filter: Function }>(query: Q, tokens: string[]): Q {
  let q: any = query;
  for (const t of tokens) {
    q = /[a-z]/.test(t) && /\d/.test(t) ? q.ilike('search_norm', `%${t}%`) : q.filter('search_norm', 'imatch', `\\m${t}`);
  }
  return q;
}
