// scripts/scrapers/price_helper.js
// Geriye dönük uyumluluk: tek fiyat yazma noktası artık lib/matching/price-writer.js.
// (Değişimde ya da 7 günlük heartbeat'te price_history yazar, fiyatı canonical ana ürüne yazar.)
const { upsertPriceAndHistory, parsePrice } = require('../../lib/matching/price-writer');

module.exports = { upsertPriceAndHistory, parsePrice };
