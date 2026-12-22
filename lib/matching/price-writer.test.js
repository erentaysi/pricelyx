// Çalıştır: npm run test:matching
const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePrice, sanitizeOriginalPrice, shouldRecordHistory, listingDecision, upsertPriceAndHistory, isOutlierPrice } = require('./price-writer');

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
          const f = [];
          const q = {
            eq(col, val) { f.push((r) => r[col] === val); return q; },
            then(res, rej) { rows.filter((r) => f.every((x) => x(r))).forEach((r) => Object.assign(r, patch)); return Promise.resolve({ error: null }).then(res, rej); },
          };
          return q;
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

test('listingDecision: kayıtlı link yapışkan, başka varyant yalnız daha ucuzsa geçer', () => {
  const now = Date.parse('2026-12-03T12:00:00Z');
  const ex = { price: 400, product_url: 'u/b', in_stock: true, updated_at: '2026-12-03T00:00:00Z' };
  assert.equal(listingDecision(null, 'u/a', 500, true, now), 'write');
  assert.equal(listingDecision(ex, 'u/b', 600, true, now), 'write');           // aynı link: gerçek fiyat değişimi
  assert.equal(listingDecision(ex, 'u/a', 500, true, now), 'skip');            // pahalı varyant
  assert.equal(listingDecision(ex, 'u/a', 350, true, now), 'switch');          // daha ucuz varyant
  assert.equal(listingDecision({ ...ex, in_stock: false }, 'u/a', 500, true, now), 'switch');
  assert.equal(listingDecision(ex, 'u/a', 300, false, now), 'skip');           // stokta olmayan varyant
  assert.equal(listingDecision({ ...ex, updated_at: '2026-11-29T00:00:00Z' }, 'u/a', 500, true, now), 'switch'); // eski link kalkmış
});

test('upsertPriceAndHistory: varyantlar aynı turda fiyatı oynatmaz, geçmişe tek satır düşer', async () => {
  const tables = { products: [{ id: 'p', canonical_id: null }], product_prices: [], price_history: [] };
  const sb = fakeSupabase(tables);
  await upsertPriceAndHistory(sb, 'p', 1, 500, 'u/a', true, { canonicalResolved: true });
  await new Promise((r) => setTimeout(r, 5));
  await upsertPriceAndHistory(sb, 'p', 1, 400, 'u/b', true, { canonicalResolved: true });
  assert.equal(tables.product_prices[0].price, 400);
  assert.equal(tables.product_prices[0].product_url, 'u/b');
  assert.deepEqual(tables.price_history.map((h) => h.price), [400]);
  // sonraki tur: pahalı varyant atlanır, ucuz olan aynı fiyatla yeni satır yazmaz
  const r = await upsertPriceAndHistory(sb, 'p', 1, 500, 'u/a', true, { canonicalResolved: true });
  assert.equal(r.skipped, 'variant');
  await upsertPriceAndHistory(sb, 'p', 1, 400, 'u/b', true, { canonicalResolved: true });
  assert.equal(tables.product_prices[0].price, 400);
  assert.deepEqual(tables.price_history.map((h) => h.price), [400]);
});

test('isUnchangedRecent: aynı satır 20 saat içinde yeniden yazılmaz, değişen ya da eski satır yazılır', () => {
  const { isUnchangedRecent } = require('./price-writer');
  const now = Date.parse('2026-12-05T12:00:00Z');
  const ex = { price: '199.90', original_price: null, product_url: 'https://m/a', in_stock: true, affiliate_url: null, updated_at: '2026-12-05T03:00:00Z' };
  const row = { price: 199.9, original_price: null, product_url: 'https://m/a', in_stock: true };
  assert.equal(isUnchangedRecent(ex, row, now), true);
  assert.equal(isUnchangedRecent(null, row, now), false);
  assert.equal(isUnchangedRecent(ex, { ...row, price: 189.9 }, now), false);
  assert.equal(isUnchangedRecent(ex, { ...row, original_price: 249.9 }, now), false);
  assert.equal(isUnchangedRecent(ex, { ...row, in_stock: false }, now), false);
  assert.equal(isUnchangedRecent(ex, { ...row, product_url: 'https://m/b' }, now), false);
  assert.equal(isUnchangedRecent(ex, { ...row, affiliate_url: 'https://aff' }, now), false);
  assert.equal(isUnchangedRecent({ ...ex, updated_at: '2026-12-04T12:00:00Z' }, row, now), false); // 24 saat: tazelenir
  assert.equal(isUnchangedRecent({ ...ex, updated_at: 'bozuk' }, row, now), false);
});

test('isOutlierPrice: yalnız diğer mağazaların ortancasının 8 katından uzak fiyatlar', () => {
  assert.equal(isOutlierPrice(2014755, [3350]), true);   // milyonluk nevresim
  assert.equal(isOutlierPrice(20, [269, 670]), true);     // çok ucuz başka ürün
  assert.equal(isOutlierPrice(4399, [1700]), false);      // gerçek outlet farkı
  assert.equal(isOutlierPrice(999, []), false);           // tek mağaza: karşılaştırma yok
  assert.equal(isOutlierPrice(500, ['400', null, 0]), false);
});

test('buildPriceRow: kaynak kargo bilgisi vermediyse eski yazı silinir, alan hiç gelmediyse dokunulmaz', () => {
  const { buildPriceRow, isUnchangedRecent } = require('./price-writer');
  assert.equal(buildPriceRow(10, 'u', true, { shippingInfo: null }).shipping_info, null);
  assert.equal(buildPriceRow(10, 'u', true, { shippingInfo: '2 günde kargoda' }).shipping_info, '2 günde kargoda');
  assert.equal('shipping_info' in buildPriceRow(10, 'u', true, {}), false);
  const ex = { price: 10, original_price: null, product_url: 'u', in_stock: true, shipping_info: 'Ücretsiz Kargo', updated_at: new Date().toISOString() };
  assert.equal(isUnchangedRecent(ex, buildPriceRow(10, 'u', true, { shippingInfo: null })), false);
  assert.equal(isUnchangedRecent({ ...ex, shipping_info: null }, buildPriceRow(10, 'u', true, { shippingInfo: null })), true);
});

test('buildPriceRow: bilinmeyen stok (null) stokta diye yazılmaz', () => {
  const { buildPriceRow, isUnchangedRecent } = require('./price-writer');
  assert.equal(buildPriceRow(10, 'u', null).in_stock, null);
  assert.equal(buildPriceRow(10, 'u').in_stock, true);
  assert.equal(buildPriceRow(10, 'u', false).in_stock, false);
  const ex = { price: 10, original_price: null, product_url: 'u', in_stock: true, updated_at: new Date().toISOString() };
  assert.equal(isUnchangedRecent(ex, buildPriceRow(10, 'u', null)), false);
  assert.equal(isUnchangedRecent({ ...ex, in_stock: null }, buildPriceRow(10, 'u', null)), true);
});
