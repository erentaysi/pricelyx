// Çalıştır: npm run test:social
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { sameListing, modelCodes } = jiti('./listing-match.ts');

test('sameListing: 6 Aralık carousel\'indeki yanlış eşleşmeler reddedilir', () => {
  // RTX 5070 Ti ↔ RTX 5090
  assert.equal(sameListing(
    'https://www.casper.com.tr/excalibur-g920-1490-cqp0a-e-i9-14900hx-1tb-m2-12gb-rtx-5070ti-win11-home-oyuncu-laptop-p-190-10118771',
    'https://www.mediamarkt.com.tr/tr/product/_casper-excalibur-g920-rtx5090-24gb-300hz-g9201490-df90x-e-i9-14900hx-32-gb-ram-1-tb-ssd-16-inc-freedos-gaming-laptop-siyah-169010635.html',
  ), false);
  // Shadow ↔ Ventus
  assert.equal(sameListing(
    'https://www.gamegaraj.com/bilgisayar-parcalari/msi-rtx-5060-ti-shadow-2x-oc-plus-8gb-128bit-gddr-ekran-karti/',
    'https://www.mediamarkt.com.tr/tr/product/_msi-ventus-2x-oc-plus-gddr7-128bit-3xdp-1xhdmi-geforce-rtxtm-5060-ti-8-gb-ekran-karti-189671348.html',
  ), false);
  // Model kodu yok: kanıt yok
  assert.equal(sameListing(
    'https://www.rossmann.com.tr/rabanne-1-million-black-edp-100-ml-erkek-parfum-3-lu-set-p-kt26110325',
    'https://www.gratis.com/erkek-parfum/paco-rabanne-million-gold-elixir-intense-erkek-parfum-100-ml-p-10213655',
  ), false);
});

test('sameListing: aynı model kodu taşıyan linkler kabul edilir', () => {
  assert.equal(sameListing(
    'https://www.sportive.com.tr/the-north-face-evolve-ii-triclimate-kadin-siyah-outdoor-mont-nf0a8e02jk31-2/',
    'https://www.sporthink.com.tr/the-north-face-evolve-ii-triclimate-kadin-siyah-kapusonlu-mont-nf0a8e02jk31',
  ), true);
  // Ayraç farkı: rtx-5070ti ↔ rtx5070ti
  assert.equal(sameListing('https://a.com/laptop-g920-rtx-5070ti-x', 'https://b.com/g920-laptop-rtx5070ti'), true);
});

test('modelCodes: mağaza ürün numaraları kod sayılmaz', () => {
  assert.deepEqual(modelCodes('https://x.com/urun-kt26110325'), []);
  assert.deepEqual(modelCodes('https://x.com/mont-wm9191-010'), ['wm9191']);
});
