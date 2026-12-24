// Çalıştır: npm run test:links
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://localhost:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'x';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'x';
const jiti = require('jiti')(__filename, { alias: { '@': require('path').join(__dirname, '..') } });
const { kindWords, rankAlternatives } = jiti('./alternatives.ts');

const p = (id, title, best_price, brand_id = 2) => ({ id, title, best_price, brand_id, store_count: 1 });
const pick = (title, price, list, brand = null) => rankAlternatives(p('ben', title, price, 1), brand, list, price).map((x) => x.id);

test('ürünün türünü söyleyen kelimeler kalır: marka, renk, ölçü, garanti atılır', () => {
  assert.deepEqual(kindWords('Philips 5000 Dikey Süpürge - Siyah (Philips Türkiye Garantili)', 'Philips'), ['dikey', 'supurge']);
  assert.deepEqual(kindWords('Osmanthus El Kremi 30 ml', 'Osmanthus'), ['el', 'kremi']);
  assert.deepEqual(kindWords('baby me - Mini 2 Numara Bebek Bezi 50 Adet', 'baby me').slice(-2), ['bebek', 'bezi']);
});

test('tamlamada önceki kelime de tutmalı: el kremi yerine saç kremi önerilmez', () => {
  assert.deepEqual(pick('Osmanthus El Kremi 30 ml', 600, [p('sac', 'Dove Saç Kremi', 500), p('el', 'Nivea El Kremi', 400)]), ['el']);
});

test('aynı tür alınır, başka tür ve aksesuar alınmaz', () => {
  const list = [p('kulaklik', 'JBL Kulaklık', 1500), p('supurge', 'Fakir Dikey Süpürge', 1500), p('kilif', 'Dikey Süpürge için Yedek Filtre', 1500)];
  assert.deepEqual(pick('Philips Dikey Süpürge', 1600, list), ['supurge']);
});

test('fiyatı çok farklı ya da fiyatsız ürün ve ürünün kendisi alınmaz', () => {
  const list = [p('ucuz', 'Dikey Süpürge', 100), p('pahali', 'Dikey Süpürge', 9000), p('fiyatsiz', 'Dikey Süpürge', null), p('ben', 'Dikey Süpürge', 1000), p('iyi', 'Dikey Süpürge', 1200)];
  assert.deepEqual(pick('Dikey Süpürge', 1000, list), ['iyi']);
});

test('aynı marka ve daha çok ortak kelime öne geçer, en çok 5 ürün', () => {
  const list = [p('baska', 'Arzum Kahve Makinesi', 1000), p('yakin', 'Delonghi Magnifica Tam Otomatik Kahve Makinesi', 1000, 1), ...[1, 2, 3, 4, 5].map((n) => p(`x${n}`, `Marka${n} Kahve Makinesi`, 1000))];
  const r = pick('Delonghi Magnifica Start Tam Otomatik Kahve Makinesi', 1000, list, 'Delonghi');
  assert.equal(r[0], 'yakin');
  assert.equal(r.length, 5);
});
