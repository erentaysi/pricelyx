// Çalıştır: npm run test:clicks
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { periodDays, summarizeClicks, loadClicks } = jiti('./click-stats.ts');
const row = (vendor_id, name, session_id, clicked_at, extra = {}) => ({
  vendor_id, vendors: { name }, session_id, clicked_at, is_affiliate: false, product_id: 'p1', products: { title: 'Ürün', slug: 'urun' }, ...extra,
});

test('dönem Türkiye gününe göre ve 14 Aralık öncesine inmeden kurulur', () => {
  const late = new Date('2026-12-22T21:30:00Z'); // Türkiye'de 23 Aralık 00:30
  assert.equal(periodDays(30, late)[0], '2026-12-14');
  assert.equal(periodDays(30, late).at(-1), '2026-12-23');
  assert.equal(periodDays(7, new Date('2027-01-31T12:00:00Z')).length, 7);
});

test('mağaza, ziyaretçi, ortaklık ve gün sayıları; kendi tıklaması ayrılır', () => {
  const rows = [
    row(1, 'Gratis', 'a', '2026-12-20T21:30:00Z'), // Türkiye'de 21 Aralık
    row(1, 'Gratis', 'a', '2026-12-21T10:00:00Z'),
    row(2, 'Amazon TR', 'b', '2026-12-20T10:00:00Z', { is_affiliate: true, product_id: 'p2', products: null }),
    row(2, 'Amazon TR', 'ben', '2026-12-20T10:00:00Z', { is_affiliate: true }),
  ];
  const r = summarizeClicks(rows, ['2026-12-20', '2026-12-21', '2026-12-22'], 'ben');
  assert.deepEqual([r.total, r.visitors, r.affiliate, r.ownClicks], [3, 2, 1, 1]);
  assert.deepEqual(r.daily.map((d) => d.clicks), [1, 2, 0]);
  assert.deepEqual(r.stores[0], { name: 'Gratis', clicks: 2, visitors: 1, affiliate: 0 });
  assert.equal(r.products.find((p) => p.clicks === 1).title, 'Ürün silinmiş');
  assert.equal(summarizeClicks(rows, [], null).total, 4);
});

test('1.000 satırdan fazlası da okunur', async () => {
  const all = Array.from({ length: 2300 }, (_, i) => ({ i }));
  const q = { select: () => q, gte: () => q, order: () => q, range: async (a, b) => ({ data: all.slice(a, b + 1), error: null }) };
  assert.equal((await loadClicks({ from: () => q }, '2026-12-14')).length, 2300);
});
