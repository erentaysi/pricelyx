const test = require('node:test');
const assert = require('node:assert/strict');
const { offerColor } = require('./offer-color');

test('mağaza başka renk satıyorsa rengi söyler', () => {
  assert.equal(offerColor('JBL Tune 530BT Kulaklık, Siyah', 'https://www.mediamarkt.com.tr/tr/product/_jbl-tune-530bt-bluetooth-kulaklik-beyaz-171302.html'), 'beyaz');
  assert.equal(offerColor('AirPods Max 2 - Mavi', 'https://www.x.com/apple-airpods-max-2-siyah'), 'siyah');
});
test('renk aynıysa, yazmıyorsa ya da alt ton ise bir şey söylemez', () => {
  assert.equal(offerColor('JBL Tune 530BT Kulaklık, Siyah', 'https://www.x.com/jbl-tune-530bt-black-kulaklik'), null);
  assert.equal(offerColor('JBL Tune 530BT Kulaklık', 'https://www.x.com/jbl-tune-530bt-beyaz'), null);
  assert.equal(offerColor('Note Foundation 110 Pure Beige', 'https://www.x.com/note-foundation-110-sari-alt-ton'), null);
  assert.equal(offerColor('Ürün Siyah', null), null);
});
