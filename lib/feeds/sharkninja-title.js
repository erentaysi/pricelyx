'use strict';
// SharkNinja model kodunu ürün adına değil linkine yazıyor. Kod olmadan "PowerDetect Speed" (IA3241UKT) "PowerDetect"e (IP3251EUT),
// "StainStriker HairPro" (PX250EUT) "StainStriker"a (PX200EUT) bağlanıyordu (14 Aralık 2026 denemesi).
// Renk eki atılır (BC251EUNV → BC251EU); T eki modelin parçasıdır (IP3251EUT).
const CODE_RE = /^([a-z]{2}\d{3,4}(?:eu|uk)t?)[a-z0-9]{0,4}$/;

/** Adda kod yoksa linkteki model kodunu sona ekler; SharkNinja linki değilse ad olduğu gibi döner. */
function sharkNinjaTitle(title, url) {
  let slug;
  try {
    const u = new URL(String(url));
    if (!/(^|\.)sharkninja\.com\.tr$/i.test(u.hostname)) return title;
    slug = u.pathname.toLowerCase().split('/').filter(Boolean).pop() || '';
  } catch { return title; }
  const code = slug.split('-').map((t) => (CODE_RE.exec(t) || [])[1]).find(Boolean);
  if (!code || String(title).toLowerCase().includes(code)) return title;
  return `${String(title).trim()} ${code.toUpperCase()}`;
}

module.exports = { sharkNinjaTitle };
