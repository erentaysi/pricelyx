// Yol haritası 4–6. gün (16 Aralık 2026): en çok aranan 2.000 elektronik ürün ve her birinde eksik mağaza.
// Yalnız okur, veritabanında hiçbir şey değiştirmez.
//
// Sıra: 1) Google'da (Search Console, son 90 gün) gösterim alan elektronik ürün sayfaları,
//       2) site aramasında geçen ürünler, 3) kalan yer mağaza sayısı çok olanlarla dolar.
// Eksik mağaza: aynı ürünün başka mağazadan gelen ama ayrı kalmış kartı. İki kart aynı ürün sayılır ancak
//   barkodları aynıysa, ya da marka + model kodu aynı ve renk/ölçü etiketleri çelişmiyorsa (aksesuar ana ürüne karışmaz).
//
// Çıktı: docs/ELEKTRONIK-2000.md (özet + ilk 100) ve docs/elektronik-2000.csv (tam liste).
// Çalıştırma: node scripts/top-electronics.mjs [--days=90] [--limit=2000]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
require('dotenv').config({ path: '.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');
const { variantOf } = require('../lib/variants.js');

const arg = (k, d) => Number((process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1]) || d;
const DAYS = arg('days', 90);
const LIMIT = arg('limit', 2000);
const ELECTRONICS_ROOT = 6;
const FRESH_DAYS = 30; // bu süreden eski fiyat "mağazada var" sayılmaz
const e = process.env;
const sb = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);

async function all(build) {
  let out = [];
  for (let o = 0; ; o += 1000) {
    const { data, error } = await build().range(o, o + 999);
    if (error) throw new Error(error.message);
    out = out.concat(data);
    if (data.length < 1000) return out;
  }
}

// --- Search Console: sayfa başına gösterim ---
async function gscPages() {
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({
    client_id: e.GOOGLE_REPORT_CLIENT_ID, client_secret: e.GOOGLE_REPORT_CLIENT_SECRET,
    refresh_token: e.GOOGLE_REPORT_REFRESH_TOKEN, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) throw new Error('Search Console token alınamadı: ' + t.error);
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const site = encodeURIComponent('sc-domain:piinti.com');
  const bySlug = new Map();
  for (let startRow = 0; ; startRow += 25000) {
    const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, {
      method: 'POST', headers: { Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate: day(DAYS + 2), endDate: day(2), dimensions: ['page'], rowLimit: 25000, startRow }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error('Search Console: ' + j.error?.message);
    for (const row of j.rows || []) {
      const m = row.keys[0].match(/\/urunler\/([^/?#]+)/);
      if (!m) continue;
      const slug = decodeURIComponent(m[1]);
      const p = bySlug.get(slug) || { impressions: 0, clicks: 0 };
      p.impressions += row.impressions; p.clicks += row.clicks;
      bySlug.set(slug, p);
    }
    if ((j.rows || []).length < 25000) return bySlug;
  }
}

const cats = await all(() => sb.from('categories').select('id, name, parent_id'));
const elecIds = new Set([ELECTRONICS_ROOT]);
for (let grew = true; grew;) { grew = false; for (const c of cats) if (!elecIds.has(c.id) && elecIds.has(c.parent_id)) { elecIds.add(c.id); grew = true; } }
const catName = new Map(cats.map((c) => [c.id, c.name]));
const vendors = new Map((await all(() => sb.from('vendors').select('id, name'))).map((v) => [v.id, v.name]));

console.log('Ürünler okunuyor...');
const products = await all(() => sb.from('products')
  .select('id, slug, title, brand_id, category_id, barcode, best_price, store_count')
  .in('category_id', [...elecIds]).is('canonical_id', null).not('slug', 'is', null).order('id'));
console.log('Elektronik kart:', products.length);

console.log('Fiyatlar okunuyor...');
const freshSince = new Date(Date.now() - FRESH_DAYS * 864e5).toISOString();
const stores = new Map(); // product_id -> Set(vendor)
const ids = products.map((p) => p.id);
for (let i = 0; i < ids.length; i += 300) {
  const { data, error } = await sb.from('product_prices').select('product_id, vendor_id, last_updated_at')
    .in('product_id', ids.slice(i, i + 300)).neq('product_url', '').gte('last_updated_at', freshSince);
  if (error) throw new Error(error.message);
  for (const r of data) { if (!stores.has(r.product_id)) stores.set(r.product_id, new Set()); stores.get(r.product_id).add(r.vendor_id); }
}

console.log('Search Console okunuyor...');
const gsc = await gscPages();
// Birleştirilmiş (canonical'a bağlı) kartların gösterimi ana karta yazılır.
const slugToId = new Map(products.map((p) => [p.slug, p.id]));
const orphanSlugs = [...gsc.keys()].filter((s) => !slugToId.has(s));
for (let i = 0; i < orphanSlugs.length; i += 200) {
  const { data } = await sb.from('products').select('slug, canonical_id').in('slug', orphanSlugs.slice(i, i + 200)).not('canonical_id', 'is', null);
  for (const r of data || []) slugToId.set(r.slug, r.canonical_id);
}
const imp = new Map();
for (const [slug, v] of gsc) {
  const id = slugToId.get(slug);
  if (!id) continue;
  const p = imp.get(id) || { impressions: 0, clicks: 0 };
  p.impressions += v.impressions; p.clicks += v.clicks;
  imp.set(id, p);
}

const searches = await all(() => sb.from('search_log').select('q'));

// --- Ayrı kalmış ikizler: aynı barkod, ya da aynı marka + model kodu + çelişmeyen renk/ölçü ---
const info = new Map();
const byBarcode = new Map();
const byCode = new Map();
for (const p of products) {
  const v = variantOf(p.title || '');
  info.set(p.id, v);
  const bc = String(p.barcode || '').replace(/\D/g, '');
  if (bc.length >= 8) (byBarcode.get(bc) || byBarcode.set(bc, []).get(bc)).push(p);
  if (v.code && p.brand_id != null) { const k = `${p.brand_id}|${v.code}`; (byCode.get(k) || byCode.set(k, []).get(k)).push(p); }
}
const conflict = (a, b) => (a.colors.length && b.colors.length && a.colors.join('|') !== b.colors.join('|'))
  || (a.measures.length && b.measures.length && a.measures.join('|') !== b.measures.join('|'));
function twins(p) {
  const me = info.get(p.id);
  const out = new Map();
  const bc = String(p.barcode || '').replace(/\D/g, '');
  for (const q of (bc.length >= 8 && byBarcode.get(bc)) || []) if (q.id !== p.id) out.set(q.id, { q, why: 'barkod' });
  for (const q of (me.code && byCode.get(`${p.brand_id}|${me.code}`)) || []) {
    if (q.id === p.id || out.has(q.id)) continue;
    const o = info.get(q.id);
    if (o.accessory !== me.accessory || conflict(me, o)) continue;
    out.set(q.id, { q, why: 'model kodu' });
  }
  return [...out.values()];
}

// --- Sıralama ---
const searchHits = new Map();
for (const p of products) {
  const v = info.get(p.id);
  if (!v.code) continue;
  const n = searches.filter((s) => String(s.q || '').toLowerCase().replace(/[\s-]/g, '').includes(v.code)).length;
  if (n) searchHits.set(p.id, n);
}
const ranked = products
  .map((p) => ({ p, imp: imp.get(p.id)?.impressions || 0, clk: imp.get(p.id)?.clicks || 0, srch: searchHits.get(p.id) || 0, live: stores.get(p.id)?.size || 0 }))
  .filter((r) => r.imp > 0 || r.srch > 0 || r.live >= 2)
  .sort((a, b) => b.imp - a.imp || b.srch - a.srch || b.live - a.live || Number(a.p.best_price || 0) - Number(b.p.best_price || 0))
  .slice(0, LIMIT);

const rows = ranked.map((r, i) => {
  const mine = stores.get(r.p.id) || new Set();
  const tw = twins(r.p);
  const extra = new Set();
  for (const { q } of tw) for (const vid of stores.get(q.id) || []) if (!mine.has(vid)) extra.add(vid);
  return {
    rank: i + 1, id: r.p.id, slug: r.p.slug, title: r.p.title, category: catName.get(r.p.category_id) || '',
    impressions: r.imp, clicks: r.clk, searches: r.srch, stores: mine.size, storeNames: [...mine].map((v) => vendors.get(v)).join(' + '),
    twins: tw.length, twinWhy: [...new Set(tw.map((t) => t.why))].join('+'), gain: extra.size,
    after: mine.size + extra.size, gainNames: [...extra].map((v) => vendors.get(v)).join(' + '),
    twinIds: tw.map((t) => t.q.id).join(' '),
  };
});

// --- Çıktı ---
const count = (f) => rows.filter(f).length;
const stat = {
  total: rows.length, fromGoogle: count((r) => r.impressions > 0),
  now3: count((r) => r.stores >= 3), after3: count((r) => r.after >= 3),
  now2: count((r) => r.stores >= 2), after2: count((r) => r.after >= 2),
  withTwins: count((r) => r.twins > 0), withGain: count((r) => r.gain > 0), zero: count((r) => r.stores === 0),
};
const vendorGap = new Map();
for (const r of rows) for (const n of ['Trendyol', 'Hepsiburada', 'Amazon TR', 'MediaMarkt', 'Teknosa', 'Vatan Bilgisayar'])
  if (!r.storeNames.split(' + ').includes(n)) vendorGap.set(n, (vendorGap.get(n) || 0) + 1);

const csvEsc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const cols = ['rank', 'title', 'category', 'impressions', 'clicks', 'searches', 'stores', 'storeNames', 'twins', 'twinWhy', 'gain', 'after', 'gainNames', 'slug', 'id', 'twinIds'];
writeFileSync('docs/elektronik-2000.csv', '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvEsc(r[c])).join(','))].join('\n'));

const tl = (n) => n.toLocaleString('tr-TR');
const md = [
  `# En çok aranan ${tl(stat.total)} elektronik ürün ve eksik mağazalar`,
  '',
  `${new Date().toISOString().slice(0, 10)} tarihinde \`node scripts/top-electronics.mjs\` ile üretildi. Tam liste: \`docs/elektronik-2000.csv\`.`,
  `Sıra: Google'da son ${DAYS} günde gösterim (Search Console) → site araması → canlı mağaza sayısı. Mağaza: son ${FRESH_DAYS} günde fiyatı güncellenen.`,
  '',
  '## Özet',
  '',
  '| | Bugün | Ayrı kalmış kartlar birleşirse |',
  '|---|---|---|',
  `| 3+ mağazada | ${tl(stat.now3)} | ${tl(stat.after3)} |`,
  `| 2+ mağazada | ${tl(stat.now2)} | ${tl(stat.after2)} |`,
  `| Hiç güncel fiyatı yok | ${tl(stat.zero)} | |`,
  '',
  `- Listede Google'dan gösterim alan ürün: ${tl(stat.fromGoogle)}; kalanlar canlı mağaza sayısıyla eklendi.`,
  `- Başka mağazada ayrı kartı olabilecek ürün: ${tl(stat.withTwins)}; bunların ${tl(stat.withGain)} tanesinde birleşme yeni mağaza ekler.`,
  '- **Bu sayılar üst sınır, otomatik birleştirme için kullanılmaz.** 16 Aralık\'ta 28 aday elle kontrol edildi, ~10\'u gerçekten aynı ürün:',
  '  model kodu çoğu zaman ürünü ayırmıyor (ECAM290.61 / .83, aynı kodlu farklı işlemcili laptoplar, "N4500" işlemci kodu, süpürge + ütü setleri).',
  '- Sonuç: eksik olan kendi kartlarımızın birleşmesi değil, **mağaza linkinin kendisi**.',
  '',
  '## Listedeki ürünlerde hangi büyük mağaza eksik',
  '',
  '| Mağaza | Eksik olduğu ürün |', '|---|---|',
  ...[...vendorGap].sort((a, b) => b[1] - a[1]).map(([n, c]) => `| ${n} | ${tl(c)} |`),
  '',
  '## İlk 100',
  '',
  '| # | Ürün | Gösterim | Mağaza | Birleşirse | Eklenecek |', '|---|---|---|---|---|---|',
  ...rows.slice(0, 100).map((r) => `| ${r.rank} | [${r.title.slice(0, 70).replace(/\|/g, '/')}](https://www.piinti.com/urunler/${r.slug}) | ${tl(r.impressions)} | ${r.stores} | ${r.after} | ${r.gainNames || ''} |`),
  '',
];
writeFileSync('docs/ELEKTRONIK-2000.md', md.join('\n'));
console.log(stat);
console.log('Eksik büyük mağaza:', Object.fromEntries(vendorGap));
