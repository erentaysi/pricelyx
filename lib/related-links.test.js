// Çalıştır: npm run test:links
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://localhost:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'x';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'x';
const jiti = require('jiti')(__filename, { alias: { '@': require('path').join(__dirname, '..') } });
const { rotate } = jiti('./related-links.ts');
const { nearFirstPage, refreshSearchedProducts } = jiti('./monitoring/searched-products.ts');

test('dilim ürüne göre değişir, aynı ürün için hep aynıdır', () => {
  const list = Array.from({ length: 40 }, (_, i) => i);
  assert.deepEqual(rotate(list, 'abc', 5), rotate(list, 'abc', 5));
  assert.equal(new Set(rotate(list, 'abc', 5)).size, 5);
  const used = new Set(Array.from({ length: 300 }, (_, i) => rotate(list, `urun-${i}`, 5)).flat());
  assert.equal(used.size, 40); // linkler listenin tamamına dağılır
  assert.deepEqual(rotate([1, 2], 'abc', 5), [1, 2]);
});

test('yalnız ilk sayfaya yakın ve yeterince görünen ürünler seçilir', () => {
  const pages = new Map([['iyi', { impressions: 50, position: 9 }], ['ilk3', { impressions: 50, position: 2 }], ['uzak', { impressions: 50, position: 45 }], ['az', { impressions: 2, position: 9 }]]);
  assert.deepEqual(nearFirstPage(pages).map(([s]) => s), ['iyi']);
});

test('birleştirilmiş ürün ana ürüne yazılır, fiyatsız ürün alınmaz', async () => {
  const products = [
    { id: 'ana', slug: 'ana', canonical_id: null, category_id: 1, best_price: 10 },
    { id: 'kopya', slug: 'kopya', canonical_id: 'ana', category_id: 1, best_price: null },
    { id: 'fiyatsiz', slug: 'fiyatsiz', canonical_id: null, category_id: 1, best_price: null },
  ];
  let written = [];
  const db = { from: () => ({
    select: () => ({ in: async (col, vals) => ({ data: products.filter((p) => vals.includes(p[col])), error: null }) }),
    upsert: async (rows) => { written.push(...rows); return { error: null }; },
    delete: () => ({ lt: async () => ({ error: null }) }),
  }) };
  const pages = new Map([['ana', { impressions: 10, position: 8 }], ['kopya', { impressions: 20, position: 12 }], ['fiyatsiz', { impressions: 20, position: 12 }]]);
  assert.equal(await refreshSearchedProducts(db, pages), 1);
  assert.deepEqual([written[0].product_id, written[0].impressions, written[0].position], ['ana', 30, 8]);
});
