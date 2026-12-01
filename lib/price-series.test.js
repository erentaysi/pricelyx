const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDailySeries, dayKey } = require('./price-series');

const D = (s) => `2026-11-${s}T10:00:00Z`;

test('fiyat bir sonraki kayda kadar ileri taşınır, günün en düşüğü hesaplanır', () => {
  const { stores, rows } = buildDailySeries([
    { price: 100, recorded_at: D('01'), vendor: 'A' },
    { price: 90, recorded_at: D('02'), vendor: 'B' },
    { price: 80, recorded_at: D('04'), vendor: 'A' },
  ], { until: Date.parse(D('05')) });
  assert.deepEqual(stores, ['A', 'B']);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((r) => r.min), [100, 90, 90, 80, 80]);
  assert.deepEqual(rows.map((r) => r.minStore), ['A', 'B', 'B', 'A', 'A']);
  assert.equal(rows[0].B, null);
  assert.equal(rows[2].A, 100);
});

test('pencere başından önceki son fiyat başlangıç değeri olur', () => {
  const { rows } = buildDailySeries([
    { price: 50, recorded_at: D('01'), vendor: 'A' },
    { price: 70, recorded_at: D('10'), vendor: 'A' },
  ], { since: Date.parse(D('08')), until: Date.parse(D('10')) });
  assert.equal(rows[0].t, dayKey(D('08')));
  assert.deepEqual(rows.map((r) => r.min), [50, 50, 70]);
});

test('boş ve hatalı girdiler', () => {
  assert.deepEqual(buildDailySeries([]), { stores: [], rows: [] });
  assert.deepEqual(buildDailySeries([{ price: 0, recorded_at: D('01') }]), { stores: [], rows: [] });
});

test('en çok kaydı olan mağazalar çizgi olur', () => {
  const h = [];
  for (const [s, n] of [['A', 5], ['B', 1], ['C', 3]]) for (let k = 0; k < n; k++) h.push({ price: 10 + k, recorded_at: D('0' + (k + 1)), vendor: s });
  assert.deepEqual(buildDailySeries(h, { maxStores: 2, until: Date.parse(D('05')) }).stores, ['A', 'C']);
});

test('8 günden eski kayıt güncel sayılmaz', () => {
  const { rows } = buildDailySeries([
    { price: 50, recorded_at: '2026-11-01T10:00:00Z', vendor: 'A' },
    { price: 90, recorded_at: '2026-11-05T10:00:00Z', vendor: 'B' },
    { price: 95, recorded_at: '2026-11-12T10:00:00Z', vendor: 'B' },
  ], { until: Date.parse('2026-11-12T10:00:00Z') });
  // A 1 Kasım'dan sonra yenilenmedi: 9 Kasım'a kadar (8 gün) geçerli, sonra yalnız B
  const byDay = Object.fromEntries(rows.map((r) => [new Date(r.t).getUTCDate(), r.min]));
  assert.equal(byDay[9], 50);
  assert.equal(byDay[10], 90);
  assert.equal(byDay[12], 95);
});
