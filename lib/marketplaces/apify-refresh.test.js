const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('./apify-refresh');

// Apify çıktılarından kısaltılmış gerçek örnekler (2 Aralık 2026 denemesi)
const TY_ITEM = {
  url: 'https://www.trendyol.com/torima/bluetooth-kulaklik-p2961-koyu-gri-p-797900211?boutiqueId=61&merchantId=424038',
  source_context: { seed_value: 'https://www.trendyol.com/torima/bluetooth-kulaklik-p2961-koyu-gri-p-797900211?boutiqueId=61&merchantId=424038' },
  pricing: { price: { original_price: { value: 749 }, selling_price: { value: 719 } }, current_price: 719 },
  availability: { in_stock: true },
  metrics: { rating: { average_rating: 3.9828869, comment_count: 772, total_count: 1344 } },
};
const HB_ITEM = {
  url: 'https://www.hepsiburada.com/bosch-bbs711tr-sarjli-supurge-pm-HBC0000A0AOLN',
  source_context: { seed_value: 'https://www.hepsiburada.com/bosch-bbs711tr-sarjli-supurge-pm-HBC0000A0AOLN' },
  pricing: { current_price: 13989, discount_rate: 0 },
  availability: { in_stock: true },
  reviews: { rating: 4.3, count: 159 },
};

test('urlKey sorguyu ve sondaki /\'ı atar', () => {
  assert.equal(m.urlKey('https://www.Trendyol.com/a/b-p-1?boutiqueId=61/'), 'https://www.trendyol.com/a/b-p-1');
  assert.equal(m.urlKey('https://x.com/a/'), 'https://x.com/a');
});

test('Trendyol kaydı: fiyat, liste fiyatı, stok, kaynaklı puan', () => {
  const r = m.mapItem(2, TY_ITEM);
  assert.equal(r.price, 719);
  assert.equal(r.originalPrice, 749);
  assert.equal(r.inStock, true);
  assert.deepEqual(r.rating, { rating: 4, reviews_count: 1344, rating_source: 'Trendyol' });
  assert.equal(r.key, m.urlKey(TY_ITEM.source_context.seed_value));
});

test('Hepsiburada kaydı: liste fiyatı yok, puan kaynağıyla', () => {
  const r = m.mapItem(3, HB_ITEM);
  assert.equal(r.price, 13989);
  assert.equal(r.originalPrice, null);
  assert.deepEqual(r.rating, { rating: 4.3, reviews_count: 159, rating_source: 'Hepsiburada' });
});

test('fiyatsız kayıt reddedilir, yorumsuz puan yazılmaz, stok dışı korunur', () => {
  assert.equal(m.mapItem(3, { ...HB_ITEM, pricing: {} }), null);
  assert.equal(m.mapItem(3, { ...HB_ITEM, reviews: { rating: 5, count: 0 } }).rating, null);
  assert.equal(m.mapItem(3, { ...HB_ITEM, availability: { in_stock: false } }).inStock, false);
  assert.equal(m.mapItem(99, HB_ITEM), null);
});

test('selectTargets yalnızca 2+ mağazalı ürünlerin TY/HB linklerini, eskiden yeniye seçer', () => {
  const rows = [
    { product_id: 'a', vendor_id: 2, product_url: 'ty-a', last_updated_at: '2026-10-01' },
    { product_id: 'a', vendor_id: 3, product_url: 'hb-a', last_updated_at: '2026-09-01' },
    { product_id: 'b', vendor_id: 2, product_url: 'ty-b', last_updated_at: '2026-08-01' }, // tek mağaza
    { product_id: 'c', vendor_id: 2, product_url: 'ty-c', last_updated_at: '2026-07-01' },
    { product_id: 'c', vendor_id: 1, product_url: 'amz-c', last_updated_at: '2026-07-01' },
    { product_id: 'd', vendor_id: 2, product_url: '', last_updated_at: '2026-01-01' }, // linksiz
    { product_id: 'd', vendor_id: 3, product_url: 'hb-d', last_updated_at: '2026-01-01' },
  ];
  const t = m.selectTargets(rows);
  assert.deepEqual(t[2], ['ty-c', 'ty-a']);
  assert.deepEqual(t[3], ['hb-a']);
  assert.deepEqual(m.selectTargets(rows, 1)[2], ['ty-c']);
});

test('bütçe: tahmin + harcama sınırı aşarsa başlatılmaz', () => {
  const est = m.estimateCostUsd({ 2: new Array(700).fill('x'), 3: new Array(700).fill('y') });
  assert.ok(est > 2 && est < 3); // 16 Aralık 2026 faturası: link başına ~0,0018 $
  assert.equal(m.fitsBudget(0.01, 5, est), true);
  assert.equal(m.fitsBudget(3.5, 5, est), false);
});

test('webhook imzası CRON_SECRET\'tan türetilir ve ona eşit değildir', () => {
  const s = m.webhookSecret('abc');
  assert.equal(s.length, 64);
  assert.notEqual(s, 'abc');
  assert.equal(m.webhookSecret(''), null);
});

test('selectWanted: Google\'da görünen, eskimiş, izinli kategorideki linkler; çok görünen önce, bütçe kadar', () => {
  const now = Date.parse('2026-12-15');
  const row = (slug, extra = {}) => ({ product_id: slug, vendor_id: 2, product_url: 'ty-' + slug, last_updated_at: '2026-08-01', slug, category_id: 64, ...extra });
  const rows = [
    row('az'), row('cok'), row('gorunmeyen'),
    row('taze', { last_updated_at: '2026-12-10' }),
    row('petshop', { category_id: 59 }),
    row('secili'),
    row('hb', { vendor_id: 3, product_url: 'hb-hb', last_updated_at: null }),
    { product_id: 'cok', vendor_id: 1, product_url: 'amz', last_updated_at: null },
  ];
  const seen = new Map([['az', 2], ['cok', 90], ['taze', 50], ['petshop', 50], ['secili', 50], ['hb', 10]]);
  const pick = (o) => m.selectWanted(rows, seen, new Set([64]), { 2: ['ty-secili'], 3: [] }, { now, ...o });
  assert.deepEqual(pick(), { 2: ['ty-cok', 'ty-az'], 3: ['hb-hb'] });
  assert.deepEqual(pick({ budgetUsd: 0.004 }), { 2: ['ty-cok'], 3: ['hb-hb'] });
});

test('Apify başka sayfadan topladığı ürünü linkimize yazmaz (16 Aralık 2026)', () => {
  const seed = 'https://www.hepsiburada.com/lenovo-thinkpad-t14-gen2-ikinci-el-p-HBCV0000DU6KP7';
  const other = { ...HB_ITEM, url: 'https://www.hepsiburada.com/yenilenmis-iphone-13-128-gb-p-HBCV000036TF47', source_context: { seed_value: seed } };
  assert.equal(m.mapItem(3, other), null);
  const store = { ...HB_ITEM, url: 'https://www.hepsiburada.com/magaza/next', source_context: { seed_value: seed } };
  assert.equal(m.mapItem(3, store), null);
});

test('Adı değişmiş linkte ürün kodu aynıysa kabul', () => {
  const r = m.mapItem(3, { ...HB_ITEM, url: 'https://www.hepsiburada.com/bosch-yeni-ad-pm-HBC0000A0AOLN?magaza=x' });
  assert.equal(r.price, 13989);
  const ty = m.mapItem(2, { ...TY_ITEM, url: 'https://www.trendyol.com/torima/yeni-ad-p-797900211' });
  assert.equal(ty.price, 719);
});

test('mapItem satıcı ve kargo bilgisini kaynağın söylediği kadar verir', () => {
  const hb = m.mapItem(3, { ...HB_ITEM, merchant: { name: ' Teknostore ' }, delivery: { shipment_information: { days_to_ship: 0 } } });
  assert.equal(hb.seller, 'Teknostore');
  assert.equal(hb.shipping, 'Aynı gün kargoda');
  assert.equal(m.mapItem(3, { ...HB_ITEM, delivery: { shipment_information: { days_to_ship: 2 } } }).shipping, '2 günde kargoda');
  assert.equal(m.mapItem(3, HB_ITEM).shipping, null);
  const promo = (name) => ({ ...TY_ITEM, seller: { primary: { name: 'Torima' } }, promotions: { items: [{ promotion_discount_type: 'Cargo', name }] } });
  const ty = m.mapItem(2, promo('350 TL ve Üzeri Kargo Bedava (Satıcı Karşılar)'));
  assert.equal(ty.seller, 'Torima');
  assert.equal(ty.shipping, ty.price >= 350 ? 'Ücretsiz kargo' : null);
  assert.equal(m.mapItem(2, promo('1.000.000 TL ve Üzeri Kargo Bedava')).shipping, null);
});

test('missedLinks: sonuç gelmeyen linkler; adı değişen link ürün kodundan tanınır', () => {
  const u = (n) => `https://www.hepsiburada.com/urun-${n}-pm-HBC${n}`;
  const asked = [1, 2, 3, 4, 5].map(u);
  const items = [{ url: u(1) }, { url: 'https://www.hepsiburada.com/yeni-ad-pm-HBC2?magaza=x' }, { source_context: { seed_value: u(3) } }, { url: u(4) }, { url: u(99), source_context: { seed_value: u(5) } }];
  assert.deepEqual(m.missedLinks(asked, items), [u(5)]); // seed'i 5 olan başka ürün, 5'in kendisi sayılmaz
  assert.deepEqual(m.missedLinks(asked, items.slice(0, 2)), []); // çoğu gelmediyse tur sorunlu: dokunulmaz
  assert.deepEqual(m.missedLinks([], []), []);
});

test('stockAfterMiss: önce bilinmiyor, ikinci kez gelmezse stokta yok', () => {
  assert.equal(m.stockAfterMiss(true), null);
  assert.equal(m.stockAfterMiss(null), false);
  assert.equal(m.stockAfterMiss(false), false);
});

test('trimToBudget: sığmayan tur atlanmaz, kalan krediye kadar baştan kesilir', () => {
  const t = { 2: Array.from({ length: 875 }, (_, i) => 't' + i), 3: Array.from({ length: 942 }, (_, i) => 'h' + i) };
  const cut = m.trimToBudget(t, 2.48, 5);
  assert.ok(cut[2].length > 500 && cut[2].length < 875 && cut[2][0] === 't0');
  assert.ok(m.fitsBudget(2.48, 5, m.estimateCostUsd(cut)));
  assert.equal(m.trimToBudget(t, 0, 5), t);
  assert.deepEqual(m.trimToBudget(t, 4.9, 5), { 2: [], 3: [] });
});
