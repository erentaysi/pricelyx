// Çalıştır: npm run test:seo
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { parseStoreQuery, storeListUrl, storeSummary } = jiti('./store-query.ts');

test('mağaza süzgeci: geçersiz değerler yok sayılır', () => {
  assert.deepEqual(parseStoreQuery({ cat: "x'; drop", sort: 'abc', page: '-1', q: '  ' }), { cat: undefined, q: undefined, sort: 'recommended', page: 1 });
  assert.deepEqual(parseStoreQuery({ cat: 'elektronik', sort: 'price_asc', page: '3', q: ['kahve', 'x'] }), { cat: 'elektronik', q: 'kahve', sort: 'price_asc', page: 3 });
});

test('süzgeçsiz ilk sayfa önbellekli adrese gider, gerisi /liste', () => {
  assert.equal(storeListUrl('n11', parseStoreQuery({})), '/magaza/n11');
  assert.equal(storeListUrl('n11', parseStoreQuery({ cat: 'elektronik', page: '2' })), '/magaza/n11/liste?cat=elektronik&page=2');
});

test('açıklama yalnız mağazanın kendi sayısını söyler', () => {
  assert.match(storeSummary({ name: 'Karaca', n: 11167, categories: [{ name: 'Ev & Yaşam', slug: 'ev', n: 1 }] }), /^Karaca mağazasındaki 11\.167 ürünün.*Ev & Yaşam/);
});
