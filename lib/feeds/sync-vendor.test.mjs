// Çalıştır: npm run test:sync
// Veritabanı zorlanırken senkronun yükü büyütmediğini dener (12 Aralık 2026: "bilinen linkler" okunamayınca
// bütün ürünler yeniden aranıyor, site çöküyordu).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
registerHooks({
  resolve(spec, ctx, next) {
    if (!spec.startsWith('@/')) return next(spec, ctx);
    const base = path.join(ROOT, spec.slice(2));
    const file = [base, `${base}.ts`, `${base}.js`].find((f) => path.extname(f) && existsSync(f));
    return next(pathToFileURL(file).href, ctx);
  },
});
const { syncVendor } = await import('./sync-vendor.ts');

const VENDOR = { id: 7, name: 'Deneme', source_type: 'xml', xml_feed_url: 'https://m/feed', store_url: null, sync_offset: 0 };
const item = (n, extra = {}) => ({
  id: String(n), title: `Deneme Kulaklık Model ${n}`, price: 100 + n, originalPrice: null, url: `https://m/${n}`,
  barcode: null, brand: null, inStock: true, image: null, ...extra,
});
const priceRow = (n, hoursAgo) => ({
  id: n, product_id: `00000000-0000-0000-0000-0000000000${10 + n}`, vendor_id: 7, price: 100 + n, original_price: null,
  product_url: `https://m/${n}`, in_stock: true, affiliate_url: null, shipping_info: null,
  updated_at: new Date(Date.now() - hoursAgo * 3600_000).toISOString(),
});

// Her isteği sayan sahte istemci. respond(table, op, single) → { data, error }
function fakeDb(respond) {
  const calls = [];
  const from = (table) => {
    let op = 'select', single = false;
    const q = new Proxy({}, {
      get(_, prop) {
        if (prop === 'then') {
          return (ok, bad) => {
            calls.push(`${op} ${table}`);
            return Promise.resolve(respond(table, op, single)).then(ok, bad);
          };
        }
        return () => {
          if (['insert', 'update', 'upsert', 'delete'].includes(prop)) op = prop;
          if (prop === 'maybeSingle' || prop === 'single') single = true;
          return q;
        };
      },
    });
    return q;
  };
  return { calls, from, rpc: async (name) => { calls.push(`rpc ${name}`); return { data: null, error: null }; } };
}
const TIMEOUT = { data: null, error: { message: 'canceling statement due to statement timeout' } };
const run = (db, items) => syncVendor(db, VENDOR, { deadline: Date.now() + 60_000, brandsCache: [], preloaded: { format: 'test', items } });

test('bilinen linkler okunamazsa ürünler yeniden aranmaz, mağaza bu tur atlanır', async () => {
  const db = fakeDb(() => TIMEOUT);
  const r = await run(db, Array.from({ length: 50 }, (_, n) => item(n)));
  assert.equal(r.status, 'skipped');
  assert.equal(r.processed, 0);
  assert.ok(db.calls.length <= 2, `en çok 2 istek beklenir, atılan: ${db.calls.length}`);
});

test('20 saat içinde yazılmış ve değişmemiş ürün için hiç istek atılmaz', async () => {
  const rows = Array.from({ length: 20 }, (_, n) => priceRow(n, 12));
  const db = fakeDb(() => ({ data: rows, error: null }));
  const r = await run(db, rows.map((_, n) => item(n, { specs: { Renk: 'Siyah' } })));
  assert.equal(r.processed, 20);
  assert.equal(r.matched, 20);
  assert.deepEqual(db.calls, ['select product_prices']);
});

test('fiyatı değişen ürün yine yazılır', async () => {
  const rows = [priceRow(1, 12)];
  const db = fakeDb((table, op, single) => {
    if (op !== 'select') return { data: null, error: null };
    if (table === 'product_prices') return { data: single ? rows[0] : rows, error: null };
    return { data: single ? null : [], error: null };
  });
  const r = await run(db, [item(1, { price: 89 })]);
  assert.equal(r.processed, 1);
  assert.ok(db.calls.includes('update product_prices'));
  assert.ok(db.calls.includes('insert price_history'));
});

test('tur sırasında veritabanı üst üste zaman aşımı verirse tur durur ve kaldığı yer korunur', async () => {
  let first = true;
  const db = fakeDb(() => { if (first) { first = false; return { data: [], error: null }; } return TIMEOUT; });
  const r = await run(db, Array.from({ length: 500 }, (_, n) => item(n)));
  assert.equal(r.status, 'skipped');
  assert.ok(r.nextOffset > 0 && r.nextOffset < 50, `nextOffset: ${r.nextOffset}`);
  assert.ok(db.calls.length < 100, `atılan istek: ${db.calls.length}`);
});

// Fotografium 14 Aralık 2026: site cevap vermeyince açılmayan sayfalar "ürün değil" diye kalıcı eleniyordu.
async function sitemapRun(status, count, body = 'x') {
  const priorities = [];
  const db = fakeDb(() => ({ data: [], error: null }));
  const from = db.from;
  db.from = (table) => {
    const q = from(table);
    return new Proxy({}, { get: (_, prop) => (prop === 'update' && table === 'sitemap_queue' ? (v) => { priorities.push(v.priority); return q.update(v); } : q[prop]) });
  };
  const realFetch = globalThis.fetch;
  let pages = 0;
  globalThis.fetch = async (u) => {
    if (String(u).endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /');
    pages++;
    return new Response(body, { status });
  };
  try {
    const items = Array.from({ length: count }, (_, n) => ({ ...item(n), title: null, price: null, url: `https://example.com/urun-${n}` }));
    const r = await syncVendor(db, { ...VENDOR, source_type: 'sitemap', store_url: 'https://example.com/s.xml' }, { deadline: Date.now() + 60_000, brandsCache: [], preloaded: { format: 'sitemap', items } });
    return { r, priorities, pages };
  } finally { globalThis.fetch = realFetch; }
}

test('sitemap: geçici hata veren sayfa elenmez, mağaza cevap vermiyorsa tur durur', async () => {
  const { r, priorities, pages } = await sitemapRun(525, 60);
  assert.ok(priorities.length > 0 && priorities.every((p) => p === undefined), 'elenmemeli (priority yazılmamalı)');
  assert.equal(r.status, 'skipped');
  assert.ok(pages <= 12, `en çok 12 sayfa denenir, denenen: ${pages}`);
});

test('sitemap: kaldırılmış sayfa (404) elenir', async () => {
  const { priorities } = await sitemapRun(404, 3);
  assert.deepEqual(priorities, [-1, -1, -1]);
});

// Reebok, Lumberjack, InStreet 23 Aralık 2026: liste yerine 200 koduyla "robot değilim" sayfası geliyordu, "0 ürün, başarılı" yazılıyordu.
const CHALLENGE = '<!doctype html><html lang="en-US" dir="ltr"><head><base href="https://www.google.com/recaptcha/challengepage/"></head></html>';
async function listRun(bodies) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(bodies[new URL(u).pathname] ?? '', { status: 200 });
  try {
    const vendor = { ...VENDOR, source_type: 'sitemap', store_url: 'https://example.com/s.xml', sitemap_filter: null };
    return await syncVendor(fakeDb(() => ({ data: null, error: null })), vendor, { deadline: Date.now() + 60_000, brandsCache: [] });
  } finally { globalThis.fetch = realFetch; }
}
const INDEX = '<sitemapindex><sitemap><loc>https://example.com/p1.xml</loc></sitemap></sitemapindex>';

test('sitemap: robot doğrulama sayfası gelirse mağaza atlanır, başarılı sayılmaz', async () => {
  for (const bodies of [{ '/s.xml': CHALLENGE }, { '/s.xml': INDEX, '/p1.xml': CHALLENGE }]) {
    const r = await listRun(bodies);
    assert.equal(r.status, 'skipped');
    assert.match(r.error, /429\/403/);
  }
});

test('sitemap: boş liste hatadır', async () => {
  for (const bodies of [{ '/s.xml': '<urlset></urlset>' }, { '/s.xml': INDEX, '/p1.xml': '<urlset></urlset>' }]) {
    assert.equal((await listRun(bodies)).status, 'error');
  }
});

test('sitemap: ürün sayfası yerine robot doğrulaması gelirse link elenmez, tur durur', async () => {
  const { r, priorities, pages } = await sitemapRun(200, 30, CHALLENGE);
  assert.equal(r.status, 'skipped');
  assert.deepEqual(priorities, []);
  assert.ok(pages <= 3, `denenen: ${pages}`);
});

test('fiyatı sitede duran ürünün sayfası kalkmışsa stokta yok yazılır, ikinci kez boşsa elenir', async () => {
  for (const [inStock, stockWrites, priority] of [[true, [false], undefined], [false, [], -1]]) {
    const row = { ...priceRow(1, 200), product_url: 'https://example.com/urun-0', in_stock: inStock };
    const stock = [], priorities = [];
    const db = fakeDb((table, op) => ({ data: table === 'product_prices' && op === 'select' ? [row] : [], error: null }));
    const from = db.from;
    db.from = (table) => {
      const q = from(table);
      return new Proxy({}, { get: (_, prop) => (prop !== 'update' ? q[prop] : (v) => {
        if (table === 'product_prices') stock.push(v.in_stock);
        if (table === 'sitemap_queue') priorities.push(v.priority);
        return q.update(v);
      }) });
    };
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (u) => new Response(String(u).endsWith('/robots.txt') ? 'User-agent: *' : '<title>Kategori</title>');
    try {
      await syncVendor(db, { ...VENDOR, source_type: 'sitemap', store_url: 'https://example.com/s.xml' }, { deadline: Date.now() + 60_000, brandsCache: [], preloaded: { format: 'sitemap', items: [{ ...item(0), title: null, price: null, url: 'https://example.com/urun-0' }] } });
    } finally { globalThis.fetch = realFetch; }
    assert.deepEqual(stock, stockWrites);
    assert.deepEqual(priorities, [priority]);
  }
});
