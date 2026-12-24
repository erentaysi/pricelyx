// Çalıştır: npm run test:seo
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { statsFromProducts, usableStats, summaryText, faqItems } = jiti('./listing-insights.ts');

const NOW = Date.now();
const offer = (vendor_id, price, days = 1, extra = {}) => ({ vendor_id, price, product_url: 'https://x', last_updated_at: new Date(NOW - days * 864e5).toISOString(), vendors: { name: `M${vendor_id}` }, ...extra });

test('kategori + marka özeti gerçek fiyatlardan hesaplanır', () => {
  const s = statsFromProducts([
    { best_price: 100, product_prices: [offer(1, 100), offer(2, 150)] },
    { best_price: '200', product_prices: [offer(1, 200), offer(3, 200, 40)] }, // 40 günlük fiyat sayılmaz
    { best_price: 300, product_prices: [offer(2, 300), offer(4, 250, 1, { product_url: '' })] }, // linksiz fiyat sayılmaz
    { best_price: null, product_prices: [offer(5, 1)] },
  ], NOW);
  assert.deepEqual([s.n, s.multi, s.min_price, s.median_price, s.median_gap, s.vendors], [3, 1, 100, 200, 0.5, 2]);
  assert.deepEqual(s.top_vendors, [{ name: 'M1', n: 1 }]);
  assert.equal(usableStats(s), false); // 5 üründen az: özet yazılmaz
});

test('yeterli üründe özet ve sorular çıkar, boş veride çökmez', () => {
  const s = statsFromProducts(Array.from({ length: 6 }, (_, i) => ({ best_price: 100 + i, product_prices: [offer(1, 100 + i)] })), NOW);
  assert.ok(usableStats(s));
  assert.match(summaryText('Philips Süpürge', s), /Philips Süpürge kategorisinde 6 ürünün/);
  assert.ok(faqItems('Philips Süpürge', s).length >= 2);
  assert.equal(usableStats(statsFromProducts([], NOW)), false);
});

test('sayfada yazan tarih en yeni fiyatın tarihidir, bugünün değil', () => {
  const s = statsFromProducts(Array.from({ length: 6 }, (_, i) => ({ best_price: 100 + i, product_prices: [offer(1, 100 + i, 5 + i)] })), NOW);
  assert.equal(s.data_date, new Date(NOW - 5 * 864e5).toISOString());
  const beklenen = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(NOW - 5 * 864e5));
  assert.ok(summaryText('X', s).includes(`(${beklenen} verisi)`));
});
