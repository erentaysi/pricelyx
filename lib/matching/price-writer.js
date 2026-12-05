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

const LISTING_STALE_MS = 3 * 86400000; // kayıtlı link 3 gündür okunmadıysa (kalkmış) başka link alınır
const SAME_RUN_MS = 3 * 3600000;        // aynı fiyat turu sayılan süre

/**
 * Aynı ürünün aynı mağazada birden çok linki (beden/renk varyantı, aynı ürüne eşleşen farklı sayfa) olabilir.
 * Hepsi aynı satıra sırayla yazılırsa fiyat her turda varyantlar arasında gidip gelir ve geçmişe sahte
 * iniş-çıkış düşer. Kural: kayıtlı link "yapışkandır"; başka link yalnızca daha ucuzsa, kayıtlı link
 * stokta değilken stoktaysa ya da kayıtlı link 3 gündür okunmuyorsa yerine geçer.
 * @returns {'write'|'switch'|'skip'}
 */
function listingDecision(existing, url, price, inStock, now = Date.now()) {
  if (!existing || !existing.product_url || existing.product_url === url) return 'write';
  const age = now - new Date(existing.updated_at).getTime();
  if (!(age < LISTING_STALE_MS)) return 'switch';
  if (existing.in_stock === false && inStock !== false) return 'switch';
  if (inStock === false && existing.in_stock !== false) return 'skip';
  return price < Number(existing.price) - 0.005 ? 'switch' : 'skip';
}

const UNCHANGED_REFRESH_MS = 20 * 3600000; // değişmeyen satırın "son kontrol" zamanı en çok günde bir yazılır

/**
 * Satır aynıysa ve son 20 saatte yazıldıysa yeniden yazmaya gerek yok: günde iki senkron aynı fiyatı
 * tekrar tekrar yazıp veritabanının disk kotasını bitiriyordu. Gösterilen "güncellendi" zamanı en çok
 * 20 saat geride kalır (hiçbir zaman olduğundan yeni görünmez); geçmiş heartbeat'i sonraki yazımda tutulur.
 */
function isUnchangedRecent(existing, row, now = Date.now()) {
  if (!existing) return false;
  const age = now - new Date(existing.updated_at).getTime();
  if (!(age >= 0 && age < UNCHANGED_REFRESH_MS)) return false;
  const sameNum = (a, b) => (a == null && b == null) || (a != null && b != null && samePrice(a, b));
  return samePrice(existing.price, row.price)
    && sameNum(existing.original_price, row.original_price)
    && existing.product_url === row.product_url
    && (existing.in_stock !== false) === row.in_stock
    && (row.affiliate_url === undefined || existing.affiliate_url === row.affiliate_url)
    && (row.shipping_info === undefined || existing.shipping_info === row.shipping_info);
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
      .select('id, price, original_price, product_url, in_stock, affiliate_url, shipping_info, updated_at').eq('product_id', pId).eq('vendor_id', vendorId).maybeSingle();
    if (selErr) throw selErr;

    const decision = listingDecision(existing, url, price, inStock);
    if (decision === 'skip') return { success: true, productId: pId, isNew: false, historyInserted: false, skipped: 'variant' };
    if (decision === 'write' && isUnchangedRecent(existing, row)) {
      return { success: true, productId: pId, isNew: false, historyInserted: false, unchanged: true };
    }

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

    // Aynı turda daha ucuz varyanta geçildiyse az önce pahalı varyantın yazdığı geçmiş satırı düzeltilir (sahte düşüş olmasın).
    if (decision === 'switch' && last && Date.now() - new Date(last.recorded_at).getTime() < SAME_RUN_MS
        && Math.abs(new Date(last.recorded_at).getTime() - new Date(existing.updated_at).getTime()) < 1000) {
      const { error } = await supabase.from('price_history').update({ price, recorded_at: nowIso })
        .eq('product_id', pId).eq('vendor_id', vendorId).eq('recorded_at', last.recorded_at);
      if (error) throw error;
      return { success: true, productId: pId, isNew: false, historyInserted: false };
    }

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

module.exports = { parsePrice, sanitizeOriginalPrice, shouldRecordHistory, listingDecision, isUnchangedRecent, upsertPriceAndHistory, HEARTBEAT_DAYS };
