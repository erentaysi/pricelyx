// Google'da gösterilen ama güncel fiyatı olmayan elektronik sayfalarına Hepsiburada/Trendyol linki bulur (16 Aralık 2026).
// Liste: docs/elektronik-2000.csv (scripts/top-electronics.mjs), gösterimi olan ve güncel mağazası 0 olan ürünler.
//
// Adımlar (her biri ayrı çalıştırılır; ara dosyalar .cache/store-links/ altında):
//   node scripts/find-store-links.mjs plan                     ürünler + arama metinleri + tahmini maliyet (ücretsiz)
//     (--liste=aranan: elektronik listesi yerine Google'da ilk sayfaya yakın, tek mağazalı ürünler; run ve match'e de eklenir)
//   node scripts/find-store-links.mjs run --vendor=3 [--limit=3] [--max=N]   Apify araması (bütçe yetmiyorsa başlamaz)
//   node scripts/find-store-links.mjs match --vendor=3          sonuçları ürünlerle eşleştirir, kontrol listesi yazar (yazmaz)
//   node scripts/find-store-links.mjs write --vendor=3          kontrol listesindeki "evet" satırlarını fiyat olarak yazar
//
// Eşleşme lib/matching/product-matching.js'in kuralıyla (feed'lerde kullanılan): barkod, güçlü model kodu ya da yüksek
// başlık benzerliği; özellik (GB, işlemci), renk, ikinci el, aksesuar çelişkisi olan aday reddedilir. Yalnız barkod ve
// model kodu eşleşmeleri kendiliğinden "evet" olur; başlık benzerliği "kontrol" olarak kalır.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const require = createRequire(import.meta.url);
require('dotenv').config({ path: '.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');
const { fingerprint, compareFingerprints } = require('../lib/matching/product-matching.js');
const { upsertPriceAndHistory } = require('../lib/matching/price-writer.js');
const { MARKETPLACES } = require('../lib/marketplaces/apify-refresh.js');

const [cmd = 'plan'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const VENDOR = Number(opt('vendor', 3));
const PLAN = opt('liste') === 'aranan' ? 'plan-aranan.json' : 'plan.json'; // run ve match adımlarına da aynı --liste verilir
const LIMIT = Number(opt('limit', 3)); // arama başına en çok sonuç: maliyet = ürün × LIMIT × kalem fiyatı
const DIR = '.cache/store-links';
mkdirSync(DIR, { recursive: true });
const e = process.env;
const sb = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
const APIFY = 'https://api.apify.com/v2';
const auth = { Authorization: `Bearer ${e.APIFY_API_TOKEN}` };
const mp = MARKETPLACES[VENDOR];
if (!mp) throw new Error('--vendor 2 (Trendyol) ya da 3 (Hepsiburada) olmalı');
const BAD = /(ikinci el|2\. el|yenilenmis|yenilenmiş|teşhir|teshir|outlet|refurbished)/i;

function readCsv(path) {
  const lines = readFileSync(path, 'utf8').replace(/^﻿/, '').split('\n').filter(Boolean);
  const parse = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const h = parse(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(parse(l).map((v, i) => [h[i], v])));
}
const csvEsc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;

/** Arama metni: marka + addaki model kodu varsa ikisi, yoksa parantezsiz adın ilk 8 kelimesi. */
function queryFor(title, brand) {
  const fp = fingerprint({ title, brand });
  const code = [...fp.modelCodes].filter((c) => c.length >= 5 && /[a-z]/.test(c) && /\d/.test(c)).sort((a, b) => b.length - a.length)[0];
  // Ondalık virgül (3,5 L) korunur; yalnız ayraç olan virgül, çizgi ve | atılır.
  const clean = title.replace(/\([^)]*\)/g, ' ').replace(/,(?=\s)|[|–]|\s-\s/g, ' ').replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  const b = brand && !clean.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ` : '';
  const head = words.slice(0, 8);
  // Model kodu ilk 8 kelimede yoksa addaki yazımıyla (nokta/tire korunur) sona eklenir.
  const compact = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (code && !head.some((w) => compact(w).includes(code))) {
    const orig = words.find((w) => compact(w).includes(code));
    if (orig) head.push(orig);
  }
  return (b + head.join(' ')).trim();
}

/** Google'da ilk sayfaya yakın (searched_products) ama tek mağazası olan ürünler: --liste=aranan (23 Aralık 2026). */
async function searchedSingleStore() {
  const { data, error } = await sb.from('searched_products').select('product_id, impressions').limit(1000);
  if (error) throw new Error(error.message);
  const single = new Set();
  for (let i = 0; i < data.length; i += 150) {
    const r = await sb.from('products').select('id').eq('store_count', 1).in('id', data.slice(i, i + 150).map((x) => x.product_id));
    if (r.error) throw new Error(r.error.message);
    for (const p of r.data) single.add(p.id);
  }
  return data.filter((x) => single.has(x.product_id)).map((x) => ({ id: x.product_id, impressions: x.impressions }));
}

async function plan() {
  const rows = opt('liste') === 'aranan' ? await searchedSingleStore()
    : readCsv('docs/elektronik-2000.csv').filter((r) => Number(r.impressions) > 0 && Number(r.stores) === 0);
  const ids = rows.map((r) => r.id);
  const products = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await sb.from('products').select('id, title, slug, barcode, brands(name)').in('id', ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    products.push(...data);
  }
  // Bu mağazada linki zaten olanlar (eski fiyatlı): aramaya gerek yok, tazeleme yeter.
  const linked = new Set();
  for (const vid of [2, 3]) for (let i = 0; i < ids.length; i += 200) {
    const { data } = await sb.from('product_prices').select('product_id').eq('vendor_id', vid).neq('product_url', '').in('product_id', ids.slice(i, i + 200));
    for (const r of data || []) linked.add(`${vid}|${r.product_id}`);
  }
  const imp = new Map(rows.map((r) => [r.id, Number(r.impressions)]));
  const targets = products
    .map((p) => ({ id: p.id, slug: p.slug, title: p.title, brand: p.brands?.name || null, barcode: p.barcode, impressions: imp.get(p.id) || 0,
      query: queryFor(p.title, p.brands?.name || null), linked: { 2: linked.has(`2|${p.id}`), 3: linked.has(`3|${p.id}`) } }))
    .sort((a, b) => b.impressions - a.impressions);
  writeFileSync(`${DIR}/${PLAN}`, JSON.stringify(targets, null, 1));
  for (const vid of [3, 2]) {
    const n = targets.filter((t) => !t.linked[vid]).length;
    console.log(`${MARKETPLACES[vid].name}: ${n} arama × ${LIMIT} sonuç ≈ ${(n * LIMIT * MARKETPLACES[vid].costPerItemUsd).toFixed(2)} $`);
  }
  console.log(`${targets.length} ürün; örnek aramalar:`);
  for (const t of targets.slice(0, 15)) console.log(`  ${t.impressions}\t${t.query}\t<- ${t.title.slice(0, 70)}`);
}

async function apifyUsage() {
  const d = (await (await fetch(`${APIFY}/users/me/limits`, { headers: auth })).json()).data;
  return { used: d.current.monthlyUsageUsd, max: d.limits.maxMonthlyUsageUsd, resets: d.monthlyUsageCycle.endAt };
}

async function run() {
  const targets = JSON.parse(readFileSync(`${DIR}/${PLAN}`, 'utf8')).filter((t) => !t.linked[VENDOR]).slice(Number(opt('skip', 0))).slice(0, Number(opt('max', 1e9)));
  const queries = [...new Set(targets.map((t) => t.query))];
  const estimate = queries.length * LIMIT * Number(opt('cost', mp.costPerItemUsd)); // --cost: aktörün güncel kalem fiyatı (21 Ara TY ≈ 0,00093 $, arama başına ~5 sonuç)
  const u = await apifyUsage();
  console.log(`Apify bu ay: ${u.used.toFixed(2)} / ${u.max} $ (yenilenme ${u.resets}); bu arama ≈ ${estimate.toFixed(2)} $`);
  if (u.used + estimate > u.max - 0.25) throw new Error('Bütçe yetmiyor: arama başlatılmadı.');
  const input = VENDOR === 3
    ? { queries, limit: LIMIT, maximize_coverage: false, enrich_data: false, get_reviews: false, get_qna: false }
    : { queries, limit: LIMIT, enrich_data: false, getReviews: false, getQna: false };
  const r = await (await fetch(`${APIFY}/acts/${mp.actor}/runs`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(input) })).json();
  if (!r.data?.id) throw new Error('Apify başlatılamadı: ' + JSON.stringify(r.error || r));
  console.log('Run:', r.data.id);
  let run = r.data;
  while (['READY', 'RUNNING'].includes(run.status)) {
    await new Promise((res) => setTimeout(res, 20_000));
    run = (await (await fetch(`${APIFY}/actor-runs/${run.id}`, { headers: auth })).json()).data;
    process.stdout.write(`\r${run.status} ${run.stats?.runTimeSecs || 0} sn`);
  }
  console.log();
  let items = [];
  for (let o = 0; ; o += 1000) {
    const page = await (await fetch(`${APIFY}/datasets/${run.defaultDatasetId}/items?clean=1&offset=${o}&limit=1000`, { headers: auth })).json();
    items = items.concat(page);
    if (page.length < 1000) break;
  }
  writeFileSync(`${DIR}/items-${VENDOR}.json`, JSON.stringify(items));
  console.log(`${run.status}: ${items.length} sonuç -> ${DIR}/items-${VENDOR}.json`);
}

function itemOf(it) {
  const brand = typeof it.brand === 'string' ? it.brand : it.brand?.name || null;
  const price = Number(it.pricing?.current_price ?? it.pricing?.price?.discounted_price?.value);
  const sc = it.source_context || {};
  return { title: it.title || '', brand, url: String(it.url || '').split('?')[0], price, inStock: it.availability?.in_stock !== false,
    query: sc.seed_value || sc.query || it.query || null };
}

function match() {
  const targets = JSON.parse(readFileSync(`${DIR}/${PLAN}`, 'utf8')).filter((t) => !t.linked[VENDOR]);
  const items = JSON.parse(readFileSync(`${DIR}/items-${VENDOR}.json`, 'utf8')).map(itemOf).filter((i) => i.url && i.price > 0);
  const byQuery = new Map();
  for (const i of items) (byQuery.get(i.query) || byQuery.set(i.query, []).get(i.query)).push(i);
  const out = [];
  for (const t of targets) {
    const mine = fingerprint({ title: t.title, brand: t.brand, barcode: t.barcode });
    // Sonuçta hangi aramadan geldiği yazmıyorsa bütün sonuçlar aday: eşleştirici yine aynı kuralla seçer.
    const pool = byQuery.size > 1 || !byQuery.has(null) ? (byQuery.get(t.query) || []) : items;
    let best = null;
    for (const i of pool) {
      if (BAD.test(i.title)) continue;
      const c = compareFingerprints(mine, fingerprint({ title: i.title, brand: i.brand, url: i.url }));
      if (c.match && (!best || c.score > best.c.score || (c.score === best.c.score && i.price < best.i.price))) best = { i, c };
    }
    out.push({ id: t.id, impressions: t.impressions, ours: t.title, query: t.query, found: best?.i.title || '', url: best?.i.url || '',
      price: best?.i.price || '', inStock: best?.i.inStock ?? '', method: best?.c.method || '', score: best ? best.c.score.toFixed(2) : '',
      decision: !best ? '' : best.c.method === 'title' ? 'kontrol' : 'evet' });
  }
  const cols = ['decision', 'impressions', 'ours', 'found', 'price', 'method', 'score', 'url', 'query', 'id', 'inStock'];
  writeFileSync(`${DIR}/review-${VENDOR}.csv`, '﻿' + [cols.join(','), ...out.map((r) => cols.map((c) => csvEsc(r[c])).join(','))].join('\n'));
  const n = (d) => out.filter((r) => r.decision === d).length;
  console.log(`${mp.name}: ${out.length} ürün, evet ${n('evet')}, kontrol ${n('kontrol')}, bulunamadı ${n('')}. -> ${DIR}/review-${VENDOR}.csv`);
}

async function write() {
  const rows = readCsv(`${DIR}/review-${VENDOR}.csv`).filter((r) => r.decision === 'evet');
  let ok = 0, fail = 0;
  for (const r of rows) {
    const res = await upsertPriceAndHistory(sb, r.id, VENDOR, Number(r.price), r.url, r.inStock !== 'false');
    if (res.success) ok++; else { fail++; console.log('yazılamadı', r.id, res.error || res.skipped); }
  }
  console.log(`${mp.name}: ${ok} fiyat yazıldı, ${fail} yazılamadı.`);
}

if (cmd === 'plan') await plan();
else if (cmd === 'run') await run();
else if (cmd === 'match') match();
else if (cmd === 'write') await write();
else console.log('plan | run | match | write');
