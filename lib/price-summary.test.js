// Çalıştır: npm run test:summary
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { priceSummary } = jiti('./price-summary.ts');
const now = new Date('2026-12-20T12:00:00Z');
const ago = (d) => new Date(now.getTime() - d * 86400000);
const o = (vendorId, vendor, price, d = 1, inStock = true) => ({ vendorId, vendor, price, inStock, updatedAt: ago(d) });

test('en ucuz, sonraki mağaza ve fark', () => {
  assert.deepEqual(priceSummary([o(2, 'Trendyol', 13700), o(3, 'Hepsiburada', 12500), o(5, 'MediaMarkt', 15000)], [], now), [
    '3 mağaza içinde en ucuzu Hepsiburada: 12.500 ₺.',
    'Sonraki en ucuz mağaza Trendyol: 13.700 ₺. Aradaki fark 1.200 ₺ (%9).',
  ]);
});

test('tek mağazada özet yok', () => {
  assert.deepEqual(priceSummary([o(2, 'Trendyol', 100)], [], now), []);
  assert.deepEqual(priceSummary([o(2, 'Trendyol', 100), o(3, 'Hepsiburada', 0)], [], now), []);
});

test('aynı fiyatta fark yazılmaz', () => {
  assert.match(priceSummary([o(2, 'A', 100), o(3, 'B', 100)], [], now)[0], /A ve B aynı fiyatı veriyor/);
});

test('geçmiş: yalnız en ucuz mağazanın kaydı, son güncellemeye kadar', () => {
  const offers = [o(3, 'Hepsiburada', 900, 2), o(2, 'Trendyol', 1000)];
  const h = [{ vendorId: 3, price: 1000, at: ago(12) }, { vendorId: 2, price: 5000, at: ago(15) }];
  assert.ok(priceSummary(offers, h, now).includes('Hepsiburada fiyatı takip ettiğimiz 10 günde %10 düştü (1.000 ₺ → 900 ₺).'));
  // 3 Aralık 2026 öncesi kayıt kullanılmaz
  assert.equal(priceSummary(offers, [{ vendorId: 3, price: 1000, at: ago(30) }], now).length, 2);
});

test('eski fiyat ve stok uyarısı', () => {
  const l = priceSummary([o(3, 'Hepsiburada', 900, 10, false), o(2, 'Trendyol', 1000)], [], now);
  assert.ok(l.includes('Hepsiburada bu ürünü stokta yok gösteriyor.'));
  assert.ok(l.includes('Son güncelleme: Hepsiburada 10 gün önce. Almadan önce mağazadaki fiyatı kontrol et.'));
});

test('hiçbir mağazada stok yoksa en ucuz denmez', () => {
  assert.deepEqual(priceSummary([o(3, 'Hepsiburada', 900, 1, false), o(2, 'Trendyol', 1000, 1, false)], [], now), [
    '2 mağaza da bu ürünü stokta yok gösteriyor. Son görülen en düşük fiyat: Hepsiburada, 900 ₺.',
  ]);
});
