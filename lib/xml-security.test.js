// Çalıştır: npm run test:security
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { sanitizeText } = jiti('./xml-security.ts');

test('etiketler atılır, düz metin kalır', () => {
  assert.equal(sanitizeText('<b>Philips</b> Airfryer <img src=x onerror=alert(1)> XXL'), 'Philips Airfryer XXL');
  assert.equal(sanitizeText('Ürün<script>alert(1)</script> adı'), 'Ürün adı');
  assert.equal(sanitizeText('a<!-- yorum -->b'), 'a b');
});

test('entity çözülür, < > kalmaz', () => {
  assert.equal(sanitizeText('Tom &amp; Jerry &#39;Set&#39;'), "Tom & Jerry 'Set'");
  assert.equal(sanitizeText('&lt;script&gt;alert(1)&lt;/script&gt;'), 'scriptalert(1)/script');
  assert.equal(sanitizeText('&#9999999999;x'), 'x');
});

test('boş ve sayı girdiler', () => {
  assert.equal(sanitizeText(null), '');
  assert.equal(sanitizeText(undefined), '');
  assert.equal(sanitizeText(1299.9), '1299.9');
  assert.equal(sanitizeText('  çok   boşluk  '), 'çok boşluk');
});
