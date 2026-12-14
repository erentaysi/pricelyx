const test = require('node:test');
const assert = require('node:assert/strict');
const { sharkNinjaTitle } = require('./sharkninja-title');
const { fingerprint, compareFingerprints } = require('../matching/product-matching');
const P = 'https://www.sharkninja.com.tr/products/';

test('model kodu linkten ada eklenir, renk eki atılır', () => {
  assert.equal(sharkNinjaTitle('Shark StainStriker HairPro', P + 'px250eut-shark-stainstriker-hairpro'), 'Shark StainStriker HairPro PX250EUT');
  assert.equal(sharkNinjaTitle('Ninja Blast Max', P + 'bc251eunv-ninja-blast-max-tasinabilir-blender-mavi'), 'Ninja Blast Max BC251EU');
});

test('kod yoksa, adda zaten varsa ya da başka mağazaysa ad değişmez', () => {
  assert.equal(sharkNinjaTitle('Ninja Crispi', P + 'ninja-crispi-4-in-1-tasinabilir-turuncu'), 'Ninja Crispi');
  assert.equal(sharkNinjaTitle('Ninja Luxe ES601EU', P + 'es601eu-ninja'), 'Ninja Luxe ES601EU');
  assert.equal(sharkNinjaTitle('Ninja', 'https://www.trendyol.com/es601eu-ninja'), 'Ninja');
  assert.equal(sharkNinjaTitle('Ninja', null), 'Ninja');
});

const same = (a, slug, b) => compareFingerprints(fingerprint({ title: sharkNinjaTitle(a, P + slug) }), fingerprint({ title: b })).match;
test('farklı modeller birleşmez, aynı model birleşir', () => {
  assert.equal(same('Shark StainStriker HairPro - Pet Başlıklı, Koltuk Yıkama ve Leke Çıkarma Makinesi', 'px250eut-shark-stainstriker-hairpro-pet-koltuk',
    'Shark StainStriker – Pet Başlıklı, Koltuk Yıkama ve Leke Çıkarma Makinesi PX200EUT'), false);
  assert.equal(same('Shark® PowerDetect Speed™ Clean & Empty - Auto Empty Sistemli Pet Başlıklı Şarjlı Dikey Süpürge', 'ia3241ukt-shark-powerdetect-speed',
    'Shark PowerDetect Clean&Empty Auto-Empty Sistemli Pet Başlıklı Şarjlı Dikey Süpürge IP3251EUT'), false);
  assert.equal(same('Ninja Cold Press Juicer - Katı Meyve Sıkacağı', 'jc151eu-ninja-cold-press-juicer', 'Ninja Cold Press Juicer - Katı Meyve Sıkacağı JC151EU'), true);
  assert.equal(same('Ninja Luxe Café Premier Espresso Makinesi - Gümüş', 'es601eu-ninja-espresso-makinesi-gumus', 'Ninja Luxe Café Premier Espresso Makinesi ES601EU'), true);
});
