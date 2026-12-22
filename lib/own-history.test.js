// Çalıştır: npm run test:summary
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { priceBadges, ownHistory } = jiti('./own-history.ts');
const { sortOffers, countStores } = jiti('./price-utils.ts');
const now = new Date('2026-12-22T07:00:00Z');
const h = (vendor_id, price, day, product_id = 'p') => ({ vendor_id, product_id, price, recorded_at: `2026-12-${day}T10:00:00Z` });
const offer = (vendor_id, price) => ({ vendor_id, product_id: 'p', price });
const none = { drop: null, lowest: null };

test('yeni eklenen ucuz mağaza indirim sayılmaz (Xiaomi S20, 22 Aralık)', () => {
  assert.deepEqual(priceBadges(offer(1, 16999), [h(2, 27198, 19), h(1, 16999, 21)], now), none);
});

test('mağazanın kendi indirimi gösterilir', () => {
  const r = priceBadges(offer(1, 800), [h(1, 1000, '05'), h(2, 5000, 18), h(1, 800, 20)], now);
  assert.deepEqual(r.drop, { percent: 20, amount: 200 });
  assert.deepEqual(r.lowest, { days: 16, savings: 200 });
});

test('7 günden önceki indirim "son 7 gün" sayılmaz', () => {
  const r = priceBadges(offer(1, 800), [h(1, 1000, '04'), h(1, 800, 10)], now);
  assert.equal(r.drop, null);
  assert.equal(r.lowest.savings, 200);
});

test('zam, önemsiz fark, 3 Aralık öncesi kayıt ve başka ürünün kaydı rozet üretmez', () => {
  assert.deepEqual(priceBadges(offer(1, 1000), [h(1, 800, '05'), h(1, 1000, 20)], now), none);
  assert.deepEqual(priceBadges(offer(1, 995), [h(1, 1000, '05'), h(1, 995, 20)], now), none);
  assert.deepEqual(priceBadges(offer(1, 800), [h(1, 1000, '01'), h(1, 800, 20)], now), none);
  assert.deepEqual(priceBadges(offer(1, 800), [h(1, 1000, 18, 'q'), h(1, 800, 20)], now), none);
  assert.deepEqual(ownHistory([h(1, 1, 18)], null), []);
});

test('fiyatı gösterilemeyen Amazon sayılır ama sıralamada fiyatı belli olanların altında kalır', () => {
  const amazon = { vendor_id: 9, price: 13399, in_stock: true, isStale: true, vendors: { name: 'Amazon TR' } };
  const ty = { vendor_id: 1, price: 16999, in_stock: true, isStale: false, vendors: { name: 'Trendyol' } };
  const hb = { vendor_id: 2, price: 27198, in_stock: true, isStale: false, vendors: { name: 'Hepsiburada' } };
  const gone = { vendor_id: 3, price: 100, in_stock: false, isStale: false, vendors: { name: 'X' } };
  const old = { vendor_id: 4, price: 50, in_stock: true, isStale: true, vendors: { name: 'Y' } };
  assert.deepEqual(sortOffers([amazon, gone, hb, old, ty]).map((p) => p.vendor_id), [1, 2, 9, 3, 4]);
  assert.equal(countStores([amazon, ty, hb, { ...ty, price: 17500 }]), 3);
  assert.equal(countStores([old, ty]), 1);
});
