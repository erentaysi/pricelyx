const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { isPriceStale, isAmazonPrice, latestPerListing } = jiti('./price-utils.ts');

const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();

test('Amazon fiyatı 24 saatten eskiyse eski sayılır (ortaklık kuralı)', () => {
  assert.equal(isPriceStale({ updated_at: ago(2), vendors: { name: 'Amazon TR' } }), false);
  assert.equal(isPriceStale({ updated_at: ago(30), vendors: { name: 'Amazon TR' } }), true);
  assert.equal(isPriceStale({ updated_at: ago(30), product_url: 'https://www.amazon.com.tr/dp/B01' }), true);
});

test('Diğer mağazalarda 30 gün kuralı sürer', () => {
  assert.equal(isPriceStale({ updated_at: ago(30), vendors: { name: 'Hepsiburada' } }), false);
  assert.equal(isPriceStale({ updated_at: ago(24 * 31), vendors: { name: 'Hepsiburada' } }), true);
});

test('Amazon tanıma', () => {
  assert.equal(isAmazonPrice({ product_url: 'https://amzn.to/4eFc32d' }), true);
  assert.equal(isAmazonPrice({ product_url: 'https://amazon.com.tr.sahte.com/x' }), false);
  assert.equal(isAmazonPrice({ vendors: { name: 'Trendyol' }, product_url: 'https://www.trendyol.com/x' }), false);
});

test('engellendiğimiz mağazanın 7 günden eski fiyatı bayat', () => {
  const d = (days) => new Date(Date.now() - days * 864e5).toISOString();
  assert.strictEqual(isPriceStale({ price: 10, last_updated_at: d(8), vendors: { name: 'MediaMarkt', blocked_since: d(5) } }), true);
  assert.strictEqual(isPriceStale({ price: 10, last_updated_at: d(3), vendors: { name: 'MediaMarkt', blocked_since: d(5) } }), false);
  assert.strictEqual(isPriceStale({ price: 10, last_updated_at: d(8), vendors: { name: 'Karaca', blocked_since: null } }), false);
});

test('aynı ilanın yalnız en yeni kaydı kalır, eskisi daha ucuz olsa da', () => {
  const url = 'https://www.hepsiburada.com/supurge-pm-1';
  const old = { vendor_id: 3, product_url: url, price: 22999, last_updated_at: ago(24 * 20) };
  const now = { vendor_id: 3, product_url: url, price: 27649, last_updated_at: ago(5) };
  assert.deepEqual(latestPerListing([old, now]), [now]);
  assert.deepEqual(latestPerListing([now, old]), [now]);
});

test('aynı mağazanın farklı ilanları ayrı kalır', () => {
  const rows = [
    { vendor_id: 2, product_url: 'https://www.trendyol.com/x-p-1', price: 100, last_updated_at: ago(5) },
    { vendor_id: 2, product_url: 'https://www.trendyol.com/x-p-2', price: 110, last_updated_at: ago(50) },
  ];
  assert.deepEqual(latestPerListing(rows), rows);
});

test('tarihsiz kayıt, tarihi olan kaydın yerine geçmez', () => {
  const dated = { vendor_id: 8, product_url: 'https://www.teknosa.com/x-p-1', price: 100, last_updated_at: ago(5) };
  const undated = { vendor_id: 8, product_url: 'https://www.teknosa.com/x-p-1', price: 90 };
  assert.deepEqual(latestPerListing([undated, dated]), [dated]);
  assert.deepEqual(latestPerListing([dated, undated]), [dated]);
});

test('stokta olmayan teklif en ucuz hesabına girmez; hiçbiri stokta değilse hepsi kalır', () => {
  const { buyableOffers } = jiti('./price-utils.ts');
  const out = { price: 90, in_stock: false }, ok = { price: 100, in_stock: true }, unknown = { price: 95, in_stock: null };
  assert.deepEqual(buyableOffers([out, ok, unknown]), [ok, unknown]);
  assert.deepEqual(buyableOffers([out]), [out]);
  assert.deepEqual(buyableOffers([]), []);
});

test('allSoldOut: yalnız hepsi kesin stokta yoksa', () => {
  const { allSoldOut } = jiti('./price-utils.ts');
  assert.equal(allSoldOut([{ in_stock: false }, { in_stock: false }]), true);
  assert.equal(allSoldOut([{ in_stock: false }, { in_stock: null }]), false);
  assert.equal(allSoldOut([{ in_stock: false }, { in_stock: true }]), false);
  assert.equal(allSoldOut([]), false);
});

test('isVendorHidden: kısa engelde mağaza sayfası açık, 7 günden sonra kapalı', () => {
  const { isVendorHidden } = jiti('./price-utils.ts');
  const now = Date.parse('2026-12-25T12:00:00Z');
  const ago = (d) => new Date(now - d * 864e5).toISOString();
  assert.equal(isVendorHidden(null, now), false);
  assert.equal(isVendorHidden(ago(1), now), false);
  assert.equal(isVendorHidden(ago(6.9), now), false);
  assert.equal(isVendorHidden(ago(7), now), true);
});
