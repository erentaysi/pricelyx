#!/usr/bin/env node
// KURU ÇALIŞMA (dry-run): mevcut kopya ürünleri ortak eşleştirme modülüyle kümeler, VERİTABANINA YAZMAZ.
//
// Çıktı (varsayılan ./dry-run-output/):
//   report.md        özet: kaç ürün birleşir, önce/sonra 2+ ve 3+ mağaza oranı, örnek eşleşmeler
//   merges.csv       her birleşme: dup → keep, yöntem, skor, başlıklar (elle gözden geçirmek için)
//   merge_plan.sql   kullanıcının inceleyip KENDİSİNİN çalıştıracağı birleştirme (yedekli, tek transaction)
//   rollback.sql     merge_plan.sql'i geri alır
//
// Kullanım:
//   node scripts/dry-run-merge-report.js [--env ../../../.env.local] [--out dry-run-output]
// Yalnız SELECT yapar (service role key ile okur, çünkü RLS fiyat tablolarını korur).

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const m = require('../lib/matching/product-matching');

function arg(name, def) {
  const i = process.argv.indexOf(name);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const envCandidates = [arg('--env'), '.env.local', path.resolve(__dirname, '../../../../.env.local')].filter(Boolean);
const envFile = envCandidates.find((p) => fs.existsSync(p));
if (envFile) require('dotenv').config({ path: envFile, quiet: true });
const OUT = path.resolve(arg('--out', 'dry-run-output'));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY gerekli (--env ile .env.local yolunu verin).');
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

async function fetchAll(table, cols) {
  const rows = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from(table).select(cols).order('id').range(from, from + page - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < page) break;
  }
  return rows;
}

const sqlStr = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + '%' : '-');

function distribution(vendorSets) {
  let priced = 0, two = 0, three = 0;
  for (const set of vendorSets) {
    if (set.size >= 1) priced++;
    if (set.size >= 2) two++;
    if (set.size >= 3) three++;
  }
  return { priced, two, three };
}

async function main() {
  console.log('Okunuyor (salt okunur)...');
  const [products, brands, prices, vendors] = await Promise.all([
    fetchAll('products', 'id, title, brand_id, barcode, canonical_id'),
    fetchAll('brands', 'id, name'),
    fetchAll('product_prices', 'id, product_id, vendor_id, price, updated_at, product_url'),
    fetchAll('vendors', 'id, name'),
  ]);
  // Mağaza linki olmayan fiyatlar sayılmaz ve taşınmaz: scripts/mock-prices.js'in uydurma satırları ve test feed'i
  // (sitede de gösterilmiyorlar). Böylece oranlar gerçek karşılaştırmayı ölçer.
  const linkless = prices.filter((p) => !p.product_url);
  for (let i = prices.length - 1; i >= 0; i--) if (!prices[i].product_url) prices.splice(i, 1);
  console.log(`products=${products.length} brands=${brands.length} product_prices=${prices.length} (linksiz ${linkless.length} hariç) vendors=${vendors.length}`);

  const brandName = new Map(brands.map((b) => [b.id, b.name]));
  const byId = new Map(products.map((p) => [p.id, p]));
  const pricesByProduct = new Map();
  for (const pr of prices) {
    if (!pricesByProduct.has(pr.product_id)) pricesByProduct.set(pr.product_id, []);
    pricesByProduct.get(pr.product_id).push(pr);
  }
  const vendorSet = (id) => new Set((pricesByProduct.get(id) || []).map((p) => p.vendor_id));
  const rootOf = (p) => {
    let cur = p;
    for (let i = 0; i < 5 && cur.canonical_id && byId.has(cur.canonical_id); i++) cur = byId.get(cur.canonical_id);
    return cur;
  };

  // ÖNCE: ürün başına (canlıdaki gibi) mağaza sayısı
  const before = distribution(products.map((p) => vendorSet(p.id)));

  // 1) Mevcut canonical child'lar: fiyatları ana ürüne taşınacak (yeni kurala uyum)
  const merges = []; // { dup, keep, method, score }
  for (const p of products) {
    if (!p.canonical_id) continue;
    const root = rootOf(p);
    if (root.id !== p.id) merges.push({ dup: p.id, keep: root.id, method: 'existing_child', score: 1 });
  }

  // 2) Ana ürünler arasında kopya araması (marka bloklarında, temsilciye karşı açgözlü atama → zincirleme yok)
  const roots = products.filter((p) => !p.canonical_id);
  const familyVendors = new Map(roots.map((r) => [r.id, vendorSet(r.id)]));
  for (const mg of merges) mg.keep && familyVendors.get(mg.keep) && vendorSet(mg.dup).forEach((v) => familyVendors.get(mg.keep).add(v));

  const fps = new Map(roots.map((r) => [r.id, m.fingerprint({ title: r.title, brand: brandName.get(r.brand_id), barcode: r.barcode })]));
  const blocks = new Map();
  for (const r of roots) {
    const fp = fps.get(r.id);
    const key = fp.brand ? fp.brand.split(' ')[0] : [...fp.tokens][0] || '';
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(r);
  }
  // Barkod eşleşmeleri marka bloğundan bağımsız olmalı: aynı barkodlu kökleri ayrıca grupla
  const byBarcode = new Map();
  for (const r of roots) {
    const bc = fps.get(r.id).barcode;
    if (!bc) continue;
    if (!byBarcode.has(bc)) byBarcode.set(bc, []);
    byBarcode.get(bc).push(r);
  }

  const absorbed = new Set();
  let blockedByVendorOverlap = 0;
  const overlapSamples = [];
  const order = (a, b) => familyVendors.get(b.id).size - familyVendors.get(a.id).size || (fps.get(b.id).barcode ? 1 : 0) - (fps.get(a.id).barcode ? 1 : 0);

  for (const group of byBarcode.values()) {
    if (group.length < 2) continue;
    group.sort(order);
    const keep = group[0];
    for (const dup of group.slice(1)) {
      merges.push({ dup: dup.id, keep: keep.id, method: 'barcode', score: 1 });
      absorbed.add(dup.id);
      familyVendors.get(dup.id).forEach((v) => familyVendors.get(keep.id).add(v));
    }
  }

  for (const block of blocks.values()) {
    const members = block.filter((r) => !absorbed.has(r.id)).sort(order);
    const reps = [];
    for (const r of members) {
      const fp = fps.get(r.id);
      let best = null;
      for (const rep of reps) {
        const res = m.compareFingerprints(fp, fps.get(rep.id));
        if (!res.match) continue;
        const rank = (res.method === 'model_code' ? 2 : 1) + res.score;
        if (!best || rank > best.rank) best = { rep, res, rank };
      }
      if (!best) { reps.push(r); continue; }
      // Aynı mağaza iki tarafta da varsa: pazaryerlerinde (Trendyol/Hepsiburada) aynı ürünün birden çok ilanı olur,
      // model kodu eşleşmesi buna güvenle izin verir (mağaza başına en yeni fiyat kalır). Yalnız başlık
      // benzerliğiyle eşleşmede ise bu, farklı ürün işaretidir: birleştirme.
      const repV = familyVendors.get(best.rep.id);
      const myV = familyVendors.get(r.id);
      if (best.res.method === 'title' && [...myV].some((v) => repV.has(v))) {
        blockedByVendorOverlap++;
        if (overlapSamples.length < 15) overlapSamples.push([r.id, best.rep.id]);
        reps.push(r);
        continue;
      }
      merges.push({ dup: r.id, keep: best.rep.id, method: best.res.method, score: best.res.score });
      absorbed.add(r.id);
      myV.forEach((v) => repV.add(v));
    }
  }

  // SONRA: aile (ana ürün) başına mağaza sayısı
  const finalKeep = new Map(); // dup → nihai keep
  for (const mg of merges) finalKeep.set(mg.dup, mg.keep);
  const resolveKeep = (id) => { let cur = id; for (let i = 0; i < 6 && finalKeep.has(cur); i++) cur = finalKeep.get(cur); return cur; };
  const afterSets = new Map();
  for (const p of products) {
    const k = resolveKeep(p.id);
    if (!afterSets.has(k)) afterSets.set(k, new Set());
    vendorSet(p.id).forEach((v) => afterSets.get(k).add(v));
  }
  const after = distribution(afterSets.values());

  // Mağaza kapsaması: 3+ oranının tavanı eşleştirmeden çok, mağazaların ortak ürün kataloğuna bağlı.
  const vendorName = new Map(vendors.map((v) => [v.id, v.name]));
  const vendorStats = new Map();
  for (const set of afterSets.values()) {
    for (const v of set) {
      if (!vendorStats.has(v)) vendorStats.set(v, { families: 0, shared: 0, three: 0 });
      const st = vendorStats.get(v);
      st.families++;
      if (set.size >= 2) st.shared++;
      if (set.size >= 3) st.three++;
    }
  }

  // Fiyat satırı planı: dup'ın fiyatları keep'e taşınır; aynı mağaza iki tarafta varsa yenisi kalır.
  const moveIds = [], deleteIds = [];
  const keptRow = new Map(); // `${keep}|${vendor}` → price row
  for (const [k] of afterSets) for (const pr of pricesByProduct.get(k) || []) keptRow.set(`${k}|${pr.vendor_id}`, pr);
  const finalMerges = merges.map((mg) => ({ ...mg, keep: resolveKeep(mg.keep) }));
  for (const mg of finalMerges) {
    for (const pr of pricesByProduct.get(mg.dup) || []) {
      const key = `${mg.keep}|${pr.vendor_id}`;
      const cur = keptRow.get(key);
      if (!cur) { moveIds.push(pr.id); keptRow.set(key, pr); continue; }
      const newer = new Date(pr.updated_at || 0) > new Date(cur.updated_at || 0);
      if (newer) {
        deleteIds.push(cur.id);
        const mi = moveIds.indexOf(cur.id);
        if (mi !== -1) moveIds.splice(mi, 1);
        moveIds.push(pr.id);
        keptRow.set(key, pr);
      } else {
        deleteIds.push(pr.id);
      }
    }
  }

  fs.mkdirSync(OUT, { recursive: true });
  const byMethod = finalMerges.reduce((acc, x) => ((acc[x.method] = (acc[x.method] || 0) + 1), acc), {});
  const title = (id) => (byId.get(id) || {}).title || '';

  // merges.csv
  const csv = ['dup_id,keep_id,method,score,dup_title,keep_title']
    .concat(finalMerges.map((x) => [x.dup, x.keep, x.method, x.score.toFixed(2), JSON.stringify(title(x.dup)), JSON.stringify(title(x.keep))].join(',')));
  fs.writeFileSync(path.join(OUT, 'merges.csv'), '﻿' + csv.join('\n'));

  // merge_plan.sql
  const values = finalMerges.map((x) => `(${sqlStr(x.dup)}::uuid, ${sqlStr(x.keep)}::uuid)`).join(',\n  ');
  const idList = (ids) => (ids.length ? ids.map((i) => `${sqlStr(i)}::uuid`).join(', ') : 'NULL::uuid');
  const plan = `-- Piinti kopya ürün birleştirme planı — dry-run tarafından ${new Date().toISOString()} tarihinde üretildi.
-- OTOMATİK ÇALIŞTIRILMAZ. Çalıştırmadan önce: scraping durmuş olmalı ve dry-run hemen önce yeniden üretilmiş olmalı.
-- Ne yapar: ${finalMerges.length} kopya ürünü ana ürüne bağlar (canonical_id), fiyatlarını ve fiyat geçmişini ana ürüne taşır.
-- Kopya ürün satırları SİLİNMEZ (URL'ler çalışmaya devam eder; sayfa tarafı canonical'a yönlendirebilir).
-- Aynı mağazanın iki fiyatı çakışırsa en son güncellenen kalır, diğeri yedeklenip silinir (${deleteIds.length} satır).
BEGIN;

CREATE TABLE merge_20261129_map (dup_id uuid PRIMARY KEY, keep_id uuid NOT NULL);
INSERT INTO merge_20261129_map (dup_id, keep_id) VALUES
  ${values || "(NULL, NULL)"};

-- Yedekler (rollback.sql bunları kullanır)
CREATE TABLE merge_20261129_products_bak AS
  SELECT id, canonical_id, barcode FROM products
  WHERE id IN (SELECT dup_id FROM merge_20261129_map UNION SELECT keep_id FROM merge_20261129_map)
     OR canonical_id IN (SELECT dup_id FROM merge_20261129_map);
CREATE TABLE merge_20261129_prices_bak AS
  SELECT * FROM product_prices WHERE product_id IN (SELECT dup_id FROM merge_20261129_map UNION SELECT keep_id FROM merge_20261129_map);
CREATE TABLE merge_20261129_history_moved AS
  SELECT id, product_id FROM price_history WHERE product_id IN (SELECT dup_id FROM merge_20261129_map);

-- Çakışan (aynı mağaza) eski fiyat satırları
DELETE FROM product_prices WHERE id IN (${idList(deleteIds)});

-- Kopyanın fiyatları ve geçmişi ana ürüne
UPDATE product_prices pp SET product_id = m.keep_id
  FROM merge_20261129_map m WHERE pp.product_id = m.dup_id AND pp.id IN (${idList(moveIds)});
UPDATE price_history ph SET product_id = m.keep_id
  FROM merge_20261129_map m WHERE ph.product_id = m.dup_id;

-- Ana üründe barkod yoksa kopyanınkini al
UPDATE products k SET barcode = d.barcode
  FROM merge_20261129_map m JOIN products d ON d.id = m.dup_id
  WHERE k.id = m.keep_id AND k.barcode IS NULL AND d.barcode IS NOT NULL;

-- Aile bağı: kopya ve kopyanın çocukları ana ürüne
UPDATE products p SET canonical_id = m.keep_id
  FROM merge_20261129_map m WHERE p.canonical_id = m.dup_id;
UPDATE products p SET canonical_id = m.keep_id
  FROM merge_20261129_map m WHERE p.id = m.dup_id;

-- Kontrol: kopyalarda fiyat kalmamalı (0 beklenir)
SELECT count(*) AS dup_prices_left FROM product_prices WHERE product_id IN (SELECT dup_id FROM merge_20261129_map);

COMMIT;

ALTER TABLE merge_20261129_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE merge_20261129_products_bak ENABLE ROW LEVEL SECURITY;
ALTER TABLE merge_20261129_prices_bak ENABLE ROW LEVEL SECURITY;
ALTER TABLE merge_20261129_history_moved ENABLE ROW LEVEL SECURITY;
`;
  fs.writeFileSync(path.join(OUT, 'merge_plan.sql'), plan);

  const rollback = `-- merge_plan.sql'i geri alır (yedek tablolar duruyorsa).
BEGIN;
DELETE FROM product_prices WHERE product_id IN (SELECT dup_id FROM merge_20261129_map UNION SELECT keep_id FROM merge_20261129_map);
INSERT INTO product_prices SELECT * FROM merge_20261129_prices_bak;
UPDATE price_history ph SET product_id = h.product_id FROM merge_20261129_history_moved h WHERE ph.id = h.id;
UPDATE products p SET canonical_id = b.canonical_id, barcode = b.barcode FROM merge_20261129_products_bak b WHERE p.id = b.id;
COMMIT;
-- Not: merge sonrası scraping yeniden başladıysa yeni fiyat satırları bu geri almada silinir.
`;
  fs.writeFileSync(path.join(OUT, 'rollback.sql'), rollback);

  // targets.csv: 1-2 mağazada olan aileler için diğer mağazalarda aranacak sorgu (model kodu varsa o).
  // 3+ oranını asıl artıracak olan: küçük mağaza scraper'larının genel kelime yerine bu listeyle araması.
  const familyTitle = new Map();
  for (const k of afterSets.keys()) familyTitle.set(k, title(k));
  const targets = [...afterSets.entries()]
    .filter(([, set]) => set.size === 2)
    .map(([k, set]) => {
      const fp = fps.get(k) || m.fingerprint({ title: familyTitle.get(k) });
      const code = [...fp.modelCodes].sort((a, b) => b.length - a.length)[0];
      const brandFirst = fp.brand ? fp.brand.split(' ')[0] : '';
      return { id: k, stores: [...set].map((v) => vendorName.get(v)).join(' + '), query: code ? `${brandFirst} ${code}`.trim() : familyTitle.get(k).slice(0, 80) };
    });
  fs.writeFileSync(path.join(OUT, 'targets.csv'), '﻿' + ['product_id,current_stores,search_query']
    .concat(targets.map((t) => [t.id, JSON.stringify(t.stores), JSON.stringify(t.query)].join(','))).join('\n'));

  // report.md
  const sample = finalMerges.filter((x) => x.method !== 'existing_child').sort(() => Math.random() - 0.5).slice(0, 40);
  const report = `# Kopya ürün birleştirme — kuru çalışma raporu

Üretim: ${new Date().toISOString()} · Veritabanına yazılmadı.

## Özet

| | Önce (ürün başına) | Sonra (ana ürün başına) |
|---|---|---|
| Fiyatı olan ürün | ${before.priced} | ${after.priced} |
| 2+ mağaza | ${before.two} (${pct(before.two, before.priced)}) | ${after.two} (${pct(after.two, after.priced)}) |
| 3+ mağaza | ${before.three} (${pct(before.three, before.priced)}) | ${after.three} (${pct(after.three, after.priced)}) |

- Birleşecek ürün: **${finalMerges.length}** (${Object.entries(byMethod).map(([k, v]) => `${k}: ${v}`).join(', ')})
- Taşınacak fiyat satırı: ${moveIds.length}, çakışmadan silinecek (yedekli): ${deleteIds.length}
- Aynı mağaza iki tarafta da olduğu için birleştirilmeyen eşleşme: ${blockedByVendorOverlap}
- Toplam ürün: ${products.length}, mağaza: ${vendors.length}

## Mağaza kapsaması (birleştirme sonrası)

| Mağaza | Ürün (aile) | Başka mağazayla ortak | 3+ mağazada |
|---|---|---|---|
${[...vendorStats.entries()].sort((a, b) => b[1].families - a[1].families).map(([v, st]) => `| ${vendorName.get(v) || v} | ${st.families} | ${st.shared} (${pct(st.shared, st.families)}) | ${st.three} |`).join('\n')}

## Aynı mağaza iki tarafta olduğu için birleştirilmeyen örnekler

| Ürün A | Ürün B |
|---|---|
${overlapSamples.map(([a, b]) => `| ${title(a).replace(/\|/g, '/')} | ${title(b).replace(/\|/g, '/')} |`).join('\n')}

## Rastgele 40 örnek (elle kontrol edin)

| Yöntem | Skor | Kopya | Ana ürün |
|---|---|---|---|
${sample.map((x) => `| ${x.method} | ${x.score.toFixed(2)} | ${title(x.dup).replace(/\|/g, '/')} | ${title(x.keep).replace(/\|/g, '/')} |`).join('\n')}
`;
  fs.writeFileSync(path.join(OUT, 'report.md'), report);
  console.log(report.split('## Rastgele')[0]);
  console.log(`Dosyalar: ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
