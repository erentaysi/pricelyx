const test = require('node:test');
const assert = require('node:assert/strict');
const { samsungTitle } = require('./samsung-title');
const { fingerprint, compareFingerprints } = require('../matching/product-matching');
const S = 'https://www.samsung.com/tr/';

test('hafıza ve model kodu linkten eklenir', () => {
  assert.equal(samsungTitle('Galaxy A17 5G', S + 'smartphones/galaxy-a/galaxy-a17-5g-black-256gb-sm-a176bzkdtur/'), 'Samsung Galaxy A17 5G 256 GB');
  assert.equal(samsungTitle('Galaxy Tab S10 FE (Wi-Fi)', S + 'tablets/galaxy-tab-s/galaxy-tab-s10-fe-silver-128gb-sm-x520nzsrtur/'), 'Samsung Galaxy Tab S10 FE (Wi-Fi) 128 GB');
  assert.equal(samsungTitle('55" The Frame LS03HA 4K Samsung Vision AI Smart TV (2026)', S + 'lifestyle-tvs/the-frame/ls03ha-55-inch-qe55ls03hauxtk/'),
    '55" The Frame LS03HA 4K Samsung Vision AI Smart TV (2026) QE55LS03HAUXTK');
});
test('adda yazan kod tekrarlanmaz, iki kez uygulanınca bozulmaz, başka mağaza değişmez', () => {
  const u = S + 'audio-devices/soundbar/b400f-black-hw-b400f-tk/';
  assert.equal(samsungTitle('B-serisi Soundbar HW-B400F 2.0 ch (2025)', u), 'Samsung B-serisi Soundbar HW-B400F 2.0 ch (2025)');
  const p = S + 'smartphones/galaxy-s/galaxy-s25-ultra-black-1tb-sm-s938bzkhtur/';
  const once = samsungTitle('Galaxy S25 Ultra', p);
  assert.equal(once, 'Samsung Galaxy S25 Ultra 1 TB');
  assert.equal(samsungTitle(once, p), once);
  assert.equal(samsungTitle('Galaxy', 'https://www.trendyol.com/galaxy-256gb-sm-a176bzkdtur'), 'Galaxy');
  assert.equal(samsungTitle('Galaxy', null), 'Galaxy');
});

const same = (a, path, b) => compareFingerprints(fingerprint({ title: samsungTitle(a, S + path) }), fingerprint({ title: b })).match;
test('aynı model ve hafıza birleşir, farklı hafıza ya da model birleşmez', () => {
  const a37 = 'smartphones/galaxy-a/galaxy-a37-5g-awesome-graygreen-256gb-sm-a376bdggtur/';
  assert.equal(same('Galaxy A37 5G', a37, 'Samsung Galaxy A37 5G 8GB RAM 256GB'), true);
  assert.equal(same('Galaxy A37 5G', a37, 'Samsung Galaxy A37 5G 8GB RAM 128GB'), false);
  const fe = 'smartphones/galaxy-s/galaxy-s26-fe-black-256gb-sm-s741bzkdtur/';
  assert.equal(same('Galaxy S26 FE', fe, 'Samsung Galaxy S26 12GB Ram 256GB Hafıza Android Telefon'), false);
  assert.equal(same('Galaxy Tab S10 FE (Wi-Fi)', 'tablets/galaxy-tab-s/galaxy-tab-s10-fe-silver-128gb-sm-x520nzsrtur/', 'Samsung Galaxy Tab S10 FE+ (Wi-Fi) 128 GB'), false);
});
