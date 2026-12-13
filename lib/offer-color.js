'use strict';
const { urlName, extractTraits } = require('./matching/product-matching');

const NAMES = {
  siyah: 'siyah', beyaz: 'beyaz', mavi: 'mavi', lacivert: 'lacivert', kirmizi: 'kırmızı', bordo: 'bordo', yesil: 'yeşil', haki: 'haki',
  mor: 'mor', lila: 'lila', pembe: 'pembe', gri: 'gri', antrasit: 'antrasit', gumus: 'gümüş', altin: 'altın', turuncu: 'turuncu',
  sari: 'sarı', kahverengi: 'kahverengi', bej: 'bej',
};

/**
 * Mağaza aynı modelin başka rengini satıyorsa o renk ("beyaz"), yoksa null. Renk mağaza linkindeki addan okunur.
 * Yalnız ürün adında da linkte de renk yazıyor ve hiçbiri tutmuyorsa söylenir.
 */
function offerColor(productTitle, productUrl) {
  const name = urlName(productUrl);
  if (!name || /\balt ton/.test(name)) return null; // "sarı alt ton" fondötenin rengi değil
  const a = extractTraits(productTitle).colors;
  const b = extractTraits(name).colors;
  if (!a.size || !b.size || [...a].some((c) => b.has(c))) return null;
  return [...b].map((c) => NAMES[c]).join(', ');
}

module.exports = { offerColor };
