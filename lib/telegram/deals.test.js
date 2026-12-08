const test = require('node:test');
const assert = require('node:assert');
const { caption, productLink, istanbulNow } = require('./deals');

test('mesaj biçimi ve link', () => {
  const c = caption({ title: 'A & B <Çanta>', price: 649.99, avg30: 1748.62, drop_pct: 63, store: 'Ayakkabı Dünyası', slug: 'a-b-canta' });
  assert.strictEqual(c, [
    '🔥 A &amp; B &lt;Çanta&gt;',
    '💰 649,99 TL  (30 gün ort.: 1.749 TL)',
    '📉 %63 daha ucuz',
    '🏪 Ayakkabı Dünyası',
    '👉 Fiyat geçmişini gör: https://www.piinti.com/urunler/a-b-canta?utm_source=telegram&utm_medium=social',
  ].join('\n'));
  assert.ok(productLink('x').endsWith('?utm_source=telegram&utm_medium=social'));
});

test('İstanbul saati ve gün başı', () => {
  const r = istanbulNow(new Date('2026-12-07T21:30:00Z')); // TR 00:30, 8 Aralık
  assert.strictEqual(r.hour, 0);
  assert.strictEqual(r.dayStart, '2026-12-07T21:00:00.000Z');
  assert.strictEqual(istanbulNow(new Date('2026-12-08T05:00:00Z')).hour, 8);
});

test('Reels açıklaması hashtag satırını atar, linki ekler ve 1024 karakteri aşmaz', () => {
  const { reelCaption } = require('./deals');
  const short = reelCaption({ reel_caption: '📉 Düşenler:\n1. A\n\n#piinti #indirim' });
  assert.ok(!short.includes('#piinti'));
  assert.ok(short.endsWith('https://www.piinti.com/?utm_source=telegram&utm_medium=social'));
  const long = reelCaption({ reel_caption: 'x'.repeat(3000) });
  assert.ok(long.length <= 1024, `uzunluk ${long.length}`);
});

test('Instagram açıklaması 2200 karakteri aşmaz, piinti.com için profil linkine yönlendirir', () => {
  const { igCaption } = require('../instagram/publish');
  assert.ok(igCaption({ reel_caption: 'Fiyatlar: piinti.com' }).includes('piinti.com (link profilde)'));
  assert.ok(igCaption({ reel_caption: 'x'.repeat(5000) }).length <= 2200);
});
