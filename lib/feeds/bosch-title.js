'use strict';
// Bosch Türkiye resmî mağazası (bosch-home.com.tr, 15 Aralık 2026) model kodunu ürün adına değil linkin sonuna yazıyor:
// "Serie 2 Duvar Tipi Davlumbaz 60 cm Siyah Cam" → .../duvar-tipi-davlumbazlar/DWK63PJ61T. Kod olmadan ürün sitedeki
// kartla (ör. "Bosch DWK63PJ61T …") eşleşmez. Marka da "Bosch Ev Aletleri" yazılıyor: "Bosch" markasına bağlanır.
const HOST_RE = /(^|\.)bosch-home\.com\.tr$/i;
// Model kodu: harfle başlar, en az bir rakam içerir (BGS05A220, DWK63PJ61T). Yalnız rakamdan oluşan yedek parça
// numaraları (00468484) kod sayılmaz; o sayfalar zaten aksesuar olarak süzülür.
const CODE_RE = /^[A-Z][A-Z0-9]{5,13}$/;

function lastSegment(url) {
  try {
    const u = new URL(String(url));
    if (!HOST_RE.test(u.hostname)) return null;
    return decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '');
  } catch { return null; }
}

/** Adda kod yoksa linkteki model kodunu sona ekler; Bosch linki değilse ad olduğu gibi döner. */
function boschTitle(title, url) {
  const seg = lastSegment(url);
  if (!seg) return title;
  const code = seg.toUpperCase();
  if (!CODE_RE.test(code) || !/\d/.test(code) || String(title).toUpperCase().includes(code)) return title;
  return `${String(title).trim()} ${code}`;
}

/** Bosch mağazasının "Bosch Ev Aletleri" markası "Bosch" olur; başka mağazada marka aynen döner. */
function boschBrand(brand, url) {
  if (lastSegment(url) === null) return brand;
  return brand && /^bosch\b/i.test(String(brand).trim()) ? 'Bosch' : brand;
}

module.exports = { boschTitle, boschBrand };
