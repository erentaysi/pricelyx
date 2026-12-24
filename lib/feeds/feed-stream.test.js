const test = require('node:test');
const assert = require('node:assert');
const { unwrapTrackingUrl, collapseVariants, parseItemBlock, readGoogleFeedStream } = require('./feed-stream');

const LINK = 'https://ad.reklm.com/aff_c?offer_id=2487&amp;aff_id=42610&amp;aff_sub5=xmlfeed&amp;url=https%3A%2F%2Fwww.columbia.com.tr%2Fbeyaz-gomlek-p-202%3Fcolor%3Dbeyaz%26utm_source%3Dreklamaction%26utm_campaign%3D{affiliate_id}%26transaction_id%3D{transaction_id}';
const item = (id, size, price, avail = 'in stock', group = 'G1') => `<item><g:id>${id}</g:id><title>Silver Ridge Gömlek</title><link>${LINK}</link>
<g:price>5499.90 TRY</g:price><g:sale_price>${price} TRY</g:sale_price><g:availability>${avail}</g:availability><g:gtin>19229011530${id}</g:gtin>
<g:brand>Columbia</g:brand><g:item_group_id>${group}</g:item_group_id><g:size>${size}</g:size></item>`;

test('takip linkinden temiz mağaza linki çıkar, affiliate linki ayrı kalır', () => {
  const it = parseItemBlock(item(1, 'M', '2199.96'));
  assert.strictEqual(it.url, 'https://www.columbia.com.tr/beyaz-gomlek-p-202?color=beyaz');
  assert.match(it.affiliateUrl, /^https:\/\/ad\.reklm\.com\/aff_c\?offer_id=2487&aff_id=42610/);
  assert.strictEqual(it.groupId, 'G1');
  assert.strictEqual(it.barcode, '192290115301');
  assert.strictEqual(unwrapTrackingUrl('https://www.site.com/p/1'), null);
});

test('beden varyantları tek ürüne iner: stokta olan, sonra en ucuz', () => {
  const rows = [
    parseItemBlock(item(1, 'S', '1999.00', 'out of stock')),
    parseItemBlock(item(2, 'M', '2199.96')),
    parseItemBlock(item(3, 'L', '2099.00')),
    parseItemBlock(item(4, 'M', '899.00', 'in stock', 'G2')),
  ];
  const out = collapseVariants(rows);
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out.find((x) => x.groupId === 'G1').price, '2099.00 TRY');
});

test('akış: parçalı gelen veri okunur', async () => {
  const xml = `<?xml version="1.0"?><rss xmlns:g="http://base.google.com/ns/1.0"><channel><title>X</title>${item(1, 'S', '10')}${item(2, 'M', '9')}${item(5, 'M', '7', 'in stock', 'G9')}</channel></rss>`;
  const bytes = new TextEncoder().encode(xml);
  const body = new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 37) c.enqueue(bytes.slice(i, i + 37)); c.close(); } });
  const { rows, items } = await readGoogleFeedStream(body, { deadline: Date.now() + 5000 });
  assert.strictEqual(rows, 3);
  assert.strictEqual(items.length, 2);
});

test('withStyleCode: kodsuz başlığa item_group_id kodu eklenir', () => {
  const { withStyleCode } = require('./feed-stream');
  assert.equal(withStyleCode('PUMA Caracal Ayakkabı', '369863_03'), 'PUMA Caracal Ayakkabı 36986303');
  assert.equal(withStyleCode('PUMA 4Keeps SHAPELUXE Spor Sütyeni', '527811_01'), 'PUMA 4Keeps SHAPELUXE Spor Sütyeni 52781101');
  assert.equal(withStyleCode('Nike Revolution 8 HJ9198-100', 'HJ9198-100'), 'Nike Revolution 8 HJ9198-100');
  assert.equal(withStyleCode('Asics Gel 1011B977-005 Erkek', 'x'), 'Asics Gel 1011B977-005 Erkek');
  assert.equal(withStyleCode('Kalem', null), 'Kalem');
});

test('aynı gruptaki renkler ayrı kalır, bedenler tek ürün olur ve bütün barkodlar taşınır', () => {
  const r = (title, barcode, price) => ({ groupId: '415445', title, barcode, price, inStock: true });
  const out = collapseVariants([r('Monarch Beyaz 415445-101', '1', '100'), r('Monarch Beyaz 415445-101', '2', '90'), r('Monarch Siyah 415445-001', '3', '80')]);
  assert.strictEqual(out.length, 2);
  assert.deepStrictEqual(out[0].barcodes, ['1', '2']);
  assert.strictEqual(out[0].price, '90');
  assert.strictEqual(out[1].barcodes, undefined);
});

test('barkodsuz listede renkler ayrılmaz: aynı kodlu renkler tek karta yazılırdı', () => {
  const r = (title, price) => ({ groupId: 'G', title, barcode: null, price, inStock: true });
  const out = collapseVariants([r('Provoq Siyah Kadın Ayakkabı CWAK601024AW', '100'), r('Provoq Taba Kadın Ayakkabı CWAK601024AW', '90')]);
  assert.deepStrictEqual(out.map((x) => x.price), ['90']);
});
