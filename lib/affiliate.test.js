// Çalıştır: npm run test:affiliate
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { buildOutboundLink, withAmazonTag, applyDeepLinkTemplate } = jiti('./affiliate.ts');

test('Amazon linkine tag eklenir, eski tag değiştirilir', () => {
  assert.equal(withAmazonTag('https://www.amazon.com.tr/dp/B0ABC'), 'https://www.amazon.com.tr/dp/B0ABC?tag=piinti21-21');
  assert.equal(withAmazonTag('https://www.amazon.com.tr/dp/B0ABC?th=1&tag=baskasi-21'), 'https://www.amazon.com.tr/dp/B0ABC?th=1&tag=piinti21-21');
  assert.equal(withAmazonTag('https://www.trendyol.com/x'), null);
  assert.equal(withAmazonTag('https://amazon.com.tr.sahte.com/x'), null);
  const r = buildOutboundLink('Amazon TR', 'https://www.amazon.com.tr/dp/B0ABC');
  assert.equal(r.isAffiliate, true);
  assert.match(r.url, /tag=piinti21-21/);
});

test('mağaza şablonu ürüne özel derin link üretir; {url} yoksa kullanılmaz', () => {
  assert.equal(applyDeepLinkTemplate('https://ag.x/r?u={url}', 'https://m.com/p?a=1'), 'https://ag.x/r?u=https%3A%2F%2Fm.com%2Fp%3Fa%3D1');
  assert.equal(applyDeepLinkTemplate('https://ag.x/magaza', 'https://m.com/p'), null);
  assert.deepEqual(buildOutboundLink('Civil', 'https://m.com/p', { vendorDeepLinkTemplate: 'https://ag.x/magaza' }), { url: 'https://m.com/p', isAffiliate: false });
});

test('ürüne özel affiliate linki öncelikli', () => {
  assert.deepEqual(buildOutboundLink('Amazon TR', 'https://www.amazon.com.tr/dp/X', { productAffiliateUrl: 'https://amzn.to/abc' }), { url: 'https://amzn.to/abc', isAffiliate: true });
});

test('LG Admitad deep link, diğerleri ham link', () => {
  assert.match(buildOutboundLink('LG Türkiye', 'https://www.lg.com/tr/x').url, /^https:\/\/kjuzv\.com\/.*ulp=https%3A%2F%2Fwww\.lg\.com/);
  assert.deepEqual(buildOutboundLink('Civil', 'https://www.civilim.com/products/x'), { url: 'https://www.civilim.com/products/x', isAffiliate: false });
});
