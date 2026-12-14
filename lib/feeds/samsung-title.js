'use strict';
// Samsung Türkiye aynı adı bütün hafıza seçeneklerine veriyor ("Galaxy A17 5G"); hafıza yalnız linkte yazar.
// Renk eklenmez: sitede model + hafıza tek karttır. Telefon/tablet/saatte SM- kodu da eklenmez: diğer mağazalar yazmıyor,
// kod eklenince "Galaxy A37 5G 256 GB" kendi kartına bağlanmıyordu (14 Aralık 2026 denemesi: 93 üründe 0 eşleşme).
const CODE_RE = /^(?:hw-([a-z]{0,2}\d{3,4}[a-z]?)-tk|((?:ue|qe|mre|ls|lu|lc)\d{2}[a-z0-9]{5,}))$/;

/** Samsung linki değilse ad olduğu gibi döner. */
function samsungTitle(title, url) {
  let slug;
  try {
    const u = new URL(String(url));
    if (!/(^|\.)samsung\.com$/i.test(u.hostname)) return title;
    slug = u.pathname.toLowerCase().split('/').filter(Boolean).pop() || '';
  } catch { return title; }
  let name = String(title || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const has = (s) => name.toLowerCase().includes(s.toLowerCase());
  if (!/samsung/i.test(name)) name = `Samsung ${name}`;
  const mem = /-(\d{2,3})gb(?=-)|-(\d)tb(?=-)/.exec(slug);
  if (mem && !/\d ?(gb|tb)\b/i.test(name)) name += mem[1] ? ` ${mem[1]} GB` : ` ${mem[2]} TB`;
  const m = CODE_RE.exec((/(?:hw-[a-z0-9]+-tk|[a-z0-9]+)$/.exec(slug) || [''])[0]);
  const code = m && (m[1] ? `HW-${m[1]}` : m[2]).toUpperCase();
  if (code && !has(code)) name += ` ${code}`;
  return name;
}

module.exports = { samsungTitle };
