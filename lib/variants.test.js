const test = require('node:test');
const assert = require('node:assert');
const { variantOf, buildVariantOptions } = require('./variants');

const p = (id, title, price = 100, stores = 1) => ({ id, slug: id, title, best_price: price, store_count: stores });

test('renk ve ölçü çıkarılır, anahtar kalır', () => {
  assert.deepStrictEqual(variantOf('Reflex Plus Tavuklu Kısırlaştırılmış Kedi Maması 1,5kg').measures, ['1,5 kg']);
  assert.strictEqual(variantOf('Simple Living Zebra Desen 2\'li Kamp Sandalyesi - Lacivert / Yeşil - 50x50x78 cm').label, 'Lacivert / Yeşil');
  assert.strictEqual(variantOf('Flying Tiger Copenhagen Açık Yeşil Şamdan Mumu').label, 'Açık yeşil');
  assert.strictEqual(variantOf('Apple iPhone 16 128GB Deniz Mavisi').label, '128 GB');
});

test('kahve makinesi renk sayılmaz', () => {
  assert.strictEqual(variantOf('Arzum Kahve Makinesi').label, '');
});

test('renk ve ölçü seçenekleri gruplanır', () => {
  const cur = p('a', 'Flying Tiger Copenhagen Mavi Vakumlu Poşet Hurç');
  const opts = buildVariantOptions(cur, [
    cur,
    p('b', 'Flying Tiger Copenhagen Mor Vakumlu Poşet Hurç'),
    p('c', 'Flying Tiger Copenhagen Yeşil Vakumlu Poşet Hurç'),
    p('d', 'Flying Tiger Copenhagen Mavi Büyük Vakumlu Poşet Hurç'), // farklı ürün
  ]);
  assert.deepStrictEqual(opts.map((o) => o.label), ['Mavi', 'Mor', 'Yeşil']);
  assert.ok(opts.find((o) => o.label === 'Mavi').current);
});

test('model kodu farklıysa gruplanmaz', () => {
  const cur = p('a', 'Philips 5000 Serisi DST5020/30 Buharlı Ütü 2400W Mor');
  assert.deepStrictEqual(buildVariantOptions(cur, [p('b', 'Philips 5000 Serisi DST5030/80 Buharlı Ütü 2400W Siyah')]), []);
});

test('ürünün kendi seçeneği adında yoksa liste yok', () => {
  const cur = p('a', 'Dida Porselen Kupa');
  assert.deepStrictEqual(buildVariantOptions(cur, [p('b', 'Dida Porselen Kupa Gold')]), []);
});

test('aynı etiketten çok mağazalı olan kalır', () => {
  const cur = p('a', 'Wanpy Sığır Etli Köpek Maması 1,5kg');
  const opts = buildVariantOptions(cur, [p('b', 'Wanpy Sığır Etli Köpek Maması 12kg', 900, 1), p('c', 'Wanpy Sığır Etli Köpek Maması 12 kg', 950, 3)]);
  assert.strictEqual(opts.length, 2);
  assert.strictEqual(opts.find((o) => o.label === '12 kg').id, 'c');
});

test('yalnız renk farklı ama fiyat 1,5 kattan fazla ayrıysa seçenek değil', () => {
  const cur = p('a', 'Flying Tiger Copenhagen Mavi Vakumlu Poşet Hurç', 90);
  const opts = buildVariantOptions(cur, [p('b', 'Flying Tiger Copenhagen Mor Vakumlu Poşet Hurç', 120), p('c', 'Flying Tiger Copenhagen Yeşil Vakumlu Poşet Hurç', 660)]);
  assert.deepStrictEqual(opts.map((o) => o.label), ['Mavi', 'Mor']);
});

test('ölçü farklıysa fiyat farkı serbest', () => {
  const cur = p('a', 'Reflex Plus Kedi Maması 1,5kg', 639);
  assert.strictEqual(buildVariantOptions(cur, [p('b', 'Reflex Plus Kedi Maması 15kg', 2989)]).length, 2);
});

test('farklı mağaza adları, aynı model kodu: seçenek olur', () => {
  const cur = p('a', 'Kumtel LX-6331 Fanlı Isıtıcı - Bej', 1049);
  const opts = buildVariantOptions(cur, [
    p('b', 'Kumtel 2000 W 3 Kademeli Sıcak-Soğuk Üflemeli Elektrikli Fanlı Isıtıcı Mavi LX-6331', 949),
    p('c', 'Kumtel 2000 W 3 Kademeli Sıcak-Soğuk Üflemeli Elektrikli Fanlı Isıtıcı Pembe LX-6331', 949),
    p('d', 'Kumtel LX-6331 Uyumlu Yedek Filtre Mavi', 120), // aksesuar
  ]);
  assert.deepStrictEqual(opts.map((o) => o.label), ['Bej', 'Mavi', 'Pembe']);
});

test('model kodu çıkarımı', () => {
  const { modelCode } = require('./variants');
  assert.strictEqual(modelCode('Kumtel LX-6331 Fanlı Isıtıcı'), 'lx6331');
  assert.strictEqual(modelCode('Lenovo LOQ RTX4050 Laptop'), '');
  assert.strictEqual(modelCode('Philips 5000 Serisi DST5020/30 Buharlı Ütü'), 'dst502030');
});

test('model kodunun eki de koda dahil', () => {
  const { modelCode } = require('./variants');
  assert.strictEqual(modelCode('Nike Court Vision Lo FV9952-101'), 'fv9952101');
  assert.notStrictEqual(modelCode('Asus FX607VU-RL144 Laptop'), modelCode('Asus FX607VU-RL142 Laptop'));
});
