'use strict';
// Tek fiyat yazma noktası: product_prices güncellemesi + price_history (değişimde ya da 7 günlük heartbeat).
// /api/ingest, /api/cron/sync-xml, scripts/product-matcher.js ve scripts/scrapers/* yalnızca bunu çağırır.
// Fiyat her zaman canonical ANA ürüne yazılır.

const HEARTBEAT_DAYS = 7;
const MAX_PRICE = 10000000; // 10 milyon TL üstü: parse hatası say

/**
 * Fiyatı sayıya çevirir. TR ("1.299,90", "1.299 TL", "₺12.499") ve EN ("1299.90", "1,299.90") biçimlerini tanır.
 * Geçersiz, 0 veya negatifse null döner.
 */
function parsePrice(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  let n;
  if (typeof raw === 'number') {
    n = raw;
  } else {
    let s = String(raw).replace(/[^\d.,]/g, '');
    if (!s) return null;
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot !== -1 && lastComma !== -1) {
      // İkisi de var: sondaki ondalık ayırıcıdır.
      const dec = lastDot > lastComma ? '.' : ',';
      const thou = dec === '.' ? ',' : '.';
      s = s.split(thou).join('').replace(dec, '.');
    } else if (lastComma !== -1) {
      // Yalnız virgül: ",dd" ondalık, ",ddd" binlik.
      s = /,\d{1,2}$/.test(s) && s.split(',').length === 2 ? s.replace(',', '.') : s.split(',').join('');
    } else if (lastDot !== -1) {
      // Yalnız nokta: birden çok nokta ya da ".ddd" binlik (TR "1.299"), aksi hâlde ondalık.
      if (s.split('.').length > 2 || /\.\d{3}$/.test(s)) s = s.split('.').join('');
    }
    n = Number(s);
  }
  if (!Number.isFinite(n) || n <= 0 || n >= MAX_PRICE) return null;
  return Math.round(n * 100) / 100;
}

/** Kaynağın verdiği gerçek liste fiyatı; fiyattan büyük ve makul değilse null (sahte indirim üretilmez). */
function sanitizeOriginalPrice(original, price) {
  const o = parsePrice(original);
  if (o === null || o <= price || o > price * 5) return null;
  return o;
}

function samePrice(a, b) {
  return Math.abs(Number(a) - Number(b)) < 0.005;
}

/** Fiyat geçmişine satır gerekir mi: ilk kayıt, fiyat değişimi ya da 7 günü geçen heartbeat. */
function shouldRecordHistory(last, price, now = Date.now()) {
  if (!last) return true;
  if (!samePrice(last.price, price)) return true;
  const days = (now - new Date(last.recorded_at).getTime()) / 86400000;
  return !(days < HEARTBEAT_DAYS); // geçersiz tarih (NaN) da yazdırır
}

async function rootProductId(supabase, productId) {
  let id = productId;
  for (let hop = 0; hop < 3; hop++) {
    const { data } = await supabase.from('products').select('canonical_id').eq('id', id).maybeSingle();
    if (!data || !data.canonical_id) break;
    id = data.canonical_id;
  }
  return id;
}

/**
 * Fiyatı yazar ve geçmişi tutar.
 * Geriye dönük imza korunur: (supabase, productId, vendorId, price, url, inStock, opts)
 * @param {{originalPrice?: unknown, shippingInfo?: string|null, canonicalResolved?: boolean, affiliateUrl?: string|null}} [opts]
 *   affiliateUrl: ortaklık takip linki ("Mağazaya git" bunu kullanır)
 *   canonicalResolved: productId zaten ana ürünse (matchOrCreateProduct sonucu) canonical sorgusu atlanır
 * @returns {Promise<{success: boolean, productId?: string, isNew?: boolean, historyInserted?: boolean, error?: string}>}
 */
async function upsertPriceAndHistory(supabase, productId, vendorId, rawPrice, url, inStock = true, opts = {}) {
  try {
    const price = parsePrice(rawPrice);
    if (price === null) return { success: false, error: `Geçersiz fiyat: ${JSON.stringify(rawPrice)}` };
    if (!productId || !vendorId) return { success: false, error: 'productId/vendorId eksik' };
    if (!url || url === '#') return { success: false, error: 'Ürün URL eksik' };

    const pId = opts.canonicalResolved ? productId : await rootProductId(supabase, productId);
    const nowIso = new Date().toISOString();
    const row = {
      price,
      original_price: sanitizeOriginalPrice(opts.originalPrice, price),
      product_url: url,
      in_stock: inStock !== false,
      updated_at: nowIso,
      last_updated_at: nowIso,
    };
    if (opts.shippingInfo) row.shipping_info = opts.shippingInfo;
    if (opts.affiliateUrl) row.affiliate_url = opts.affiliateUrl;

    const { data: existing, error: selErr } = await supabase.from('product_prices')
      .select('id').eq('product_id', pId).eq('vendor_id', vendorId).maybeSingle();
    if (selErr) throw selErr;

    if (existing) {
      const { error } = await supabase.from('product_prices').update(row).eq('id', existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('product_prices').insert({ product_id: pId, vendor_id: vendorId, ...row });
      if (error) throw error;
    }

    const { data: last, error: histSelErr } = await supabase.from('price_history')
      .select('price, recorded_at')
      .eq('product_id', pId).eq('vendor_id', vendorId)
      .order('recorded_at', { ascending: false }).limit(1).maybeSingle();
    if (histSelErr) throw histSelErr;

    const record = shouldRecordHistory(last, price);
    if (record) {
      const { error } = await supabase.from('price_history').insert({ product_id: pId, vendor_id: vendorId, price, recorded_at: nowIso });
      if (error) throw error;
    }
    return { success: true, productId: pId, isNew: !existing, historyInserted: record };
  } catch (error) {
    return { success: false, error: error && error.message ? error.message : String(error) };
  }
}

module.exports = { parsePrice, sanitizeOriginalPrice, shouldRecordHistory, upsertPriceAndHistory, HEARTBEAT_DAYS };
