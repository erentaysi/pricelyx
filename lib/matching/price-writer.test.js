// Çalıştır: npm run test:matching
const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePrice, sanitizeOriginalPrice, shouldRecordHistory, upsertPriceAndHistory } = require('./price-writer');

test('parsePrice: TR ve EN biçimleri', () => {
  const cases = [
    ['1.299,90', 1299.9], ['1.299,90 TL', 1299.9], ['₺12.499', 12499], ['1.299', 1299], ['12.499.000', null],
    ['1299.90', 1299.9], ['1,299.90', 1299.9], ['1,299', 1299], ['49,9', 49.9], ['49,90', 49.9], ['999', 999],
    [1299.9, 1299.9], ['0', null], ['0,00', null], ['', null], ['abc', null], [NaN, null], [-5, null], [null, null], [undefined, null],
  ];
  for (const [raw, want] of cases) assert.equal(parsePrice(raw), want, `parsePrice(${JSON.stringify(raw)})`);
});

test('sanitizeOriginalPrice yalnızca gerçek, fiyattan büyük liste fiyatını kabul eder', () => {
  assert.equal(sanitizeOriginalPrice('1.499,00', 1299), 1499);
  assert.equal(sanitizeOriginalPrice(1299, 1299), null);
  assert.equal(sanitizeOriginalPrice(undefined, 1299), null);
  assert.equal(sanitizeOriginalPrice(99999, 100), null);
});

test('shouldRecordHistory: ilk kayıt, değişim, 7 günlük heartbeat', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  assert.equal(shouldRecordHistory(null, 100, now), true);
  assert.equal(shouldRecordHistory({ price: 120, recorded_at: '2026-11-29T11:00:00Z' }, 100, now), true);
  assert.equal(shouldRecordHistory({ price: '100.00', recorded_at: '2026-11-25T12:00:00Z' }, 100, now), false);
  assert.equal(shouldRecordHistory({ price: 100, recorded_at: '2026-11-22T12:00:00Z' }, 100, now), true);
});

// Supabase istemcisinin kullanılan kısmını taklit eden küçük sahte istemci.
function fakeSupabase(tables) {
  return {
    from(name) {
      const rows = tables[name];
      const filters = [];
      let order = null;
      const api = {
        select() { return api; },
        eq(col, val) { filters.push((r) => r[col] === val); return api; },
        order(col, { ascending }) { order = { col, ascending }; return api; },
        limit() { return api; },
        async maybeSingle() {
          let res = rows.filter((r) => filters.every((f) => f(r)));
          if (order) res = res.sort((a, b) => (a[order.col] < b[order.col] ? 1 : -1));
          return { data: res[0] || null, error: null };
        },
        insert(row) { rows.push({ id: rows.length + 1, ...row }); return Promise.resolve({ error: null }); },
        update(patch) {
          return { eq: (col, val) => { rows.filter((r) => r[col] === val).forEach((r) => Object.assign(r, patch)); return Promise.resolve({ error: null }); } };
        },
      };
      return api;
    },
  };
}

test('upsertPriceAndHistory fiyatı canonical ana ürüne yazar ve geçmiş ekler', async () => {
  const tables = {
    products: [{ id: 'child', canonical_id: 'root' }, { id: 'root', canonical_id: null }],
    product_prices: [],
    price_history: [],
  };
  const sb = fakeSupabase(tables);
  const r1 = await upsertPriceAndHistory(sb, 'child', 7, '1.299,90', 'https://x/1');
  assert.equal(r1.success, true);
  assert.equal(r1.productId, 'root');
  assert.equal(tables.product_prices[0].product_id, 'root');
  assert.equal(tables.product_prices[0].price, 1299.9);
  assert.equal(tables.product_prices[0].original_price, null);
  assert.equal(tables.price_history.length, 1);

  const r2 = await upsertPriceAndHistory(sb, 'root', 7, 1299.9, 'https://x/1');
  assert.equal(r2.historyInserted, false, 'aynı fiyat, heartbeat dolmadı');
  const r3 = await upsertPriceAndHistory(sb, 'root', 7, 1199, 'https://x/1');
  assert.equal(r3.historyInserted, true);
  assert.equal(tables.product_prices.length, 1);
  assert.equal(tables.price_history.length, 2);

  const bad = await upsertPriceAndHistory(sb, 'root', 7, 'NaN', 'https://x/1');
  assert.equal(bad.success, false);
});
