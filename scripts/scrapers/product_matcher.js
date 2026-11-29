// scripts/scrapers/product_matcher.js
// İnce sarmalayıcı: eşleştirme mantığı lib/matching/product-matching.js'te (ingest, sync-xml ve
// scripts/product-matcher.js ile aynı motor). Eşleşme her zaman canonical ANA ürünü döner;
// artık yeni "child" ürün açılmaz, fiyat ana ürüne yazılır.
const matching = require('../../lib/matching/product-matching');

let brandsCache = null;

/**
 * Ürünü eşleştirir ya da açar. brands tablosu ilk çağrıda bir kez okunur.
 * @param {object} supabase service-role istemcisi
 * @param {{title: string, brand?: string, barcode?: string, imageUrl?: string, categoryId?: number}} item
 * @returns {Promise<{productId: string, slug: string|null, created: boolean, method: string|null}>}
 */
async function matchProduct(supabase, item) {
  if (!brandsCache) {
    const { data, error } = await supabase.from('brands').select('id, name');
    if (error) throw new Error(`brands okunamadı: ${error.message}`);
    brandsCache = data || [];
  }
  return matching.matchOrCreateProduct(supabase, item, { brandsCache });
}

/** Geriye dönük: barkodla mevcut (ana) ürün id'si. */
async function findProductByBarcode(supabase, rawBarcode) {
  const barcode = matching.cleanBarcode(rawBarcode);
  if (!barcode) return null;
  const { data } = await supabase.from('products').select('id, slug, title, brand_id, barcode, canonical_id').eq('barcode', barcode).limit(1);
  if (!data || !data[0]) return null;
  return (await matching.resolveCanonical(supabase, data[0])).id;
}

module.exports = {
  matchProduct,
  normalizeTitle: matching.normalizeTitle,
  cleanBarcode: matching.cleanBarcode,
  findProductByBarcode,
};
