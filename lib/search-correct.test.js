const test = require('node:test');
const assert = require('node:assert');
const { correctTokens, distance, key } = require('./search-correct.js');

const fix = (q) => correctTokens(q.split(' ')).tokens.join(' ');

test('yanlış yazılan markalar düzelir', () => {
  assert.strictEqual(fix('filips'), 'philips');
  assert.strictEqual(fix('xiomi'), 'xiaomi');
  assert.strictEqual(fix('dayson'), 'dyson');
  assert.strictEqual(fix('bosh'), 'bosch');
  assert.strictEqual(fix('samsun'), 'samsung');
  assert.strictEqual(fix('roventa'), 'rowenta');
  assert.strictEqual(fix('ifon 16'), 'iphone 16');
});

test('yaygın kelime hataları ve ayrı yazılan adlar', () => {
  assert.strictEqual(fix('kahve makinasi'), 'kahve makinesi');
  assert.strictEqual(fix('de longhi'), 'delonghi');
  assert.strictEqual(fix('air frayer'), 'airfryer');
});

test('doğru yazılmış aramaya dokunulmaz', () => {
  for (const q of ['philips', 'iphone 16 pro max', 'air fryer', 'arcelik', 'tefal', 'sony', 'jbl', 'galaxy s25', 'wh1000xm5']) {
    assert.deepStrictEqual(correctTokens(q.split(' ')), { tokens: q.split(' '), changed: false, sure: false }, q);
  }
});

test('kısa kelime marka olmayan kelimeye çevrilmez ve ilk harf korunur', () => {
  assert.strictEqual(fix('reno'), 'reno'); // "renk" değil
  assert.strictEqual(fix('arcelik'), 'arcelik'); // "celik" değil
});

test('ses anahtarı ve uzaklık', () => {
  assert.strictEqual(key('philips'), key('filips'));
  assert.strictEqual(key('bosch'), key('bosh'));
  assert.strictEqual(distance('xiomi', 'xiaomi', 2), 1);
  assert.strictEqual(distance('lenvo', 'lenovo', 2), 1);
  assert.strictEqual(distance('abcdef', 'uvwxyz', 2), 3); // sınırı aşınca erken çıkar
});

test('hiç geçmeyen kelime "kesin" düzeltme sayılır, yaygın kelimenin düzeltmesi sayılmaz', () => {
  assert.strictEqual(correctTokens(['bosh']).sure, true);
  assert.strictEqual(correctTokens(['filips']).sure, true);
  assert.strictEqual(correctTokens(['kahve', 'makinasi']).sure, false); // makinasi 21 üründe geçiyor
});

test('yaygın kelime: çok sonuçlu arama önceden bilinir', () => {
  const { isCommonWord } = require('./search-correct.js');
  assert.equal(isCommonWord('puma', 1500), true);
  assert.equal(isCommonWord('wh1000xm5', 1500), false);
  assert.equal(isCommonWord('zzqqxx', 1500), false);
});
