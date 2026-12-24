// Çalıştır: npm run test:search
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { applySearchTokens, searchTokens, rankRows } = jiti('./search.ts');

function run(q, ordered = true) {
  const out = [];
  const query = { ilike: (_c, v) => { out.push(v); return query; }, filter: (_c, op, v) => { out.push(`${op}:${v}`); return query; } };
  applySearchTokens(query, searchTokens(q), ordered);
  return out;
}
/** Üretilen ifadeleri veritabanındaki gibi dener: normal ad + ' | ' + bitişik ad. */
function hits(q, title) {
  const words = searchTokens(title).join(' ');
  const norm = `${words} | ${words.replace(/ /g, '')}`;
  return run(q).every((p) => p.startsWith('imatch:') ? new RegExp(p.slice(7).replace(/\\m/g, '\\b')).test(norm) : norm.includes(p.slice(1, -1)));
}

test('düz kelime yalnız kelime başında, model kodu her yerde', () => {
  assert.deepEqual(run('ütü'), ['imatch:\\mutu']);
  assert.deepEqual(run('wh1000xm5'), ['%wh1000xm5%']);
  assert.equal(hits('utu', 'Futura Saat'), false);
});

test('kısa kod kelime başında aranır (zaman aşımı olmasın)', () => {
  assert.equal(run('s8 pro')[0], 'imatch:\\ms8');
  assert.ok(hits('s8 pro', 'Roborock S8 Pro Robot Süpürge'));
});

test('aralıklı yazılan model kodu bitişik yazılanı bulur', () => {
  assert.ok(hits('dst 7510', 'Philips DST7510/80 Buharlı Ütü'));
  assert.ok(hits('wh 1000 xm5', 'Sony WH1000XM5 Kulaklık'));
  assert.ok(hits('wh 1000 xm5', 'Sony WH-1000XM5 Kulaklık'));
  assert.ok(hits('fa 608 um', 'Asus TUF FA608UM-RV131'));
  assert.ok(hits('iphone 15', 'Apple iPhone 15 128 GB'));
  assert.equal(hits('dst 7510', 'Philips DST5020 Ütü'), false);
});

test('sıra bilinmiyorsa kelimeler birleştirilmez', () => {
  assert.deepEqual(run('dst 7510', false), ['imatch:\\mdst', 'imatch:\\m7510']);
});

test('sıralama veritabanındakiyle aynı: çok mağaza, ucuz, fiyatsız sonda, yeni önce', () => {
  const r = (id, store_count, best_price, created_at = '2026-01-01') => ({ id, store_count, best_price, created_at });
  const rows = [r('a', 1, null), r('b', 1, '900.50'), r('c', 3, 5000), r('d', 1, 90), r('e', 1, 90, '2026-05-01')];
  assert.deepEqual(rankRows(rows).map((x) => x.id), ['c', 'e', 'd', 'b', 'a']);
  assert.deepEqual(rankRows(rows.slice(1, 4), 'price_desc').map((x) => x.id), ['c', 'b', 'd']);
  assert.deepEqual(rankRows(rows.slice(1, 4), 'price_asc').map((x) => x.id), ['d', 'b', 'c']);
});

test('tokenFilters: kelime düzenli ifade, model kodu ilike', () => {
  const { tokenFilters } = jiti('./search.ts');
  assert.deepEqual(tokenFilters(['sony', 'wh1000xm5'], true), [{ regex: '\\msony' }, { like: '%wh1000xm5%' }]);
});
