const test = require('node:test');
const assert = require('node:assert/strict');
const { boschTitle, boschBrand } = require('./bosch-title');
const P = 'https://www.bosch-home.com.tr/tr/product/';

test('model kodu linkten ada eklenir', () => {
  assert.equal(boschTitle('Serie 2 Duvar Tipi Davlumbaz 60 cm Siyah Cam', P + 'pisirme-grubu/davlumbazlar-ve-aspiratorler/duvar-tipi-davlumbazlar/DWK63PJ61T'),
    'Serie 2 Duvar Tipi Davlumbaz 60 cm Siyah Cam DWK63PJ61T');
});

test('yedek parça numarası, adda zaten olan kod ve başka mağaza: ad değişmez', () => {
  assert.equal(boschTitle('00468484 Hortum aksesuarı', P + 'elektrikli-supurgeler/aksesuarlar/hortumlar/00468484'), '00468484 Hortum aksesuarı');
  assert.equal(boschTitle('Bosch BGS05A220 Süpürge', P + 'elektrikli-supurgeler/BGS05A220'), 'Bosch BGS05A220 Süpürge');
  assert.equal(boschTitle('Süpürge', 'https://www.trendyol.com/x/BGS05A220'), 'Süpürge');
  assert.equal(boschTitle('Süpürge', null), 'Süpürge');
});

test('marka: Bosch Ev Aletleri → Bosch yalnız Bosch mağazasında', () => {
  assert.equal(boschBrand('Bosch Ev Aletleri', P + 'x/DWK63PJ61T'), 'Bosch');
  assert.equal(boschBrand('Bosch Ev Aletleri', 'https://www.trendyol.com/x'), 'Bosch Ev Aletleri');
  assert.equal(boschBrand(null, P + 'x/DWK63PJ61T'), null);
});
