/**
 * Arama yazım düzeltmesi ("filips" -> philips, "bosh" -> bosch, "kahve makinasi" -> makinesi, "de longhi" -> delonghi).
 * Sözlük: lib/search-words.json (ürün adlarındaki kelime -> kaç üründe geçtiği; scripts/build-search-words.mjs üretir).
 * Kelime, sesçe yakın (ph=f, sh=s, w=v, y=i, çift harf tek) ve çok daha yaygın bir kelimeye çevrilir.
 * Yalnız arama az sonuç verdiğinde kullanılır (app/urunler/page.tsx); kullanıcı "yine de ... ara" ile vazgeçebilir.
 * Kelimeler lib/search.ts searchTokens çıktısıdır: Türkçe karakterleri katlanmış, yalnız a-z0-9.
 */
const { words: WORDS, brands } = require('./search-words.json');
const BRANDS = new Set(brands);

const MIN_FREQ = 10; // önerilecek kelime en az bu kadar üründe geçmeli
const RATIO = 20; // ve yazılan kelimeden en az bu kat yaygın olmalı

function key(w) {
  return w.replace(/sch/g, 's').replace(/ph/g, 'f').replace(/sh/g, 's').replace(/ck/g, 'k')
    .replace(/q/g, 'k').replace(/w/g, 'v').replace(/y/g, 'i').replace(/(.)\1+/g, '$1');
}

/** Damerau-Levenshtein (yan yana iki harfin yer değiştirmesi tek hata), max'ı aşınca erken çıkar. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) d.push([i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
  }
  return d[a.length][b.length];
}

const freq = (w) => WORDS[w] || 0;
let KEYS = null; // [kelime, anahtar, sıklık], ilk kullanımda bir kez hazırlanır
function keys() {
  if (!KEYS) KEYS = Object.entries(WORDS).filter(([, f]) => f >= MIN_FREQ).map(([w, f]) => [w, key(w), f]);
  return KEYS;
}

/** Tek kelimenin en iyi düzeltmesi ya da null. */
function correctWord(w) {
  if (!/^[a-z]{3,20}$/.test(w)) return null; // rakamlı model kodu, kısa kelime: dokunulmaz
  const k = key(w);
  const max = k.length <= 3 ? 0 : k.length <= 5 ? 1 : 2;
  const need = Math.max(MIN_FREQ, RATIO * (freq(w) + 1));
  let best = null;
  for (const [cand, ck, f] of keys()) {
    // İlk harf (sesçe) aynı olmalı: "arcelik" -> "celik", "dayson" -> "maison" olmasın.
    if (f < need || cand === w || ck[0] !== k[0]) continue;
    if (w.length <= 4 && !BRANDS.has(cand)) continue; // kısa kelime yalnız markaya: "reno" -> "renk" olmaz
    const d = distance(k, ck, max);
    if (d > max) continue;
    if (!best || d < best.d || (d === best.d && f > best.f)) best = { w: cand, d, f };
  }
  return best ? best.w : null;
}

/**
 * @param {string[]} tokens searchTokens çıktısı
 * @returns {{ tokens: string[], changed: boolean, sure: boolean }}
 * sure: değiştirilen her kelime ürün adlarında hiç geçmiyor ("bosh", "filips"); asıl arama boşuna yapılmaz.
 */
function correctTokens(tokens) {
  const out = [];
  let changed = false;
  let sure = true;
  for (let i = 0; i < tokens.length; i++) {
    const a = tokens[i], b = tokens[i + 1];
    // Biri pek bilinmeyen iki kelime, birleşince yaygın bir kelimeyse birleşir ("de longhi" -> delonghi,
    // "air frayer" -> airfryer). İkisi de bilinen kelimeyse ("pro max") dokunulmaz.
    if (b && /^[a-z]+$/.test(a) && /^[a-z]+$/.test(b) && Math.min(freq(a), freq(b)) < MIN_FREQ) {
      const joined = a + b;
      const j = freq(joined) >= MIN_FREQ ? joined : correctWord(joined);
      if (j) { out.push(j); changed = true; if (freq(a) && freq(b)) sure = false; i++; continue; }
    }
    const c = correctWord(a);
    if (c) { out.push(c); changed = true; if (freq(a)) sure = false; } else out.push(a);
  }
  return { tokens: out, changed, sure: changed && sure };
}

/** Kelime ürün adlarında en az n kez geçiyor mu (sözlüğün üretildiği güne göre). */
const isCommonWord = (w, n) => freq(w) >= n;

module.exports = { isCommonWord, correctTokens, correctWord, distance, key };
