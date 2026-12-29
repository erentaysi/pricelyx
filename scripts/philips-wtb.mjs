// Philips "nereden alınır" servisinden mağaza fiyatları (15 Aralık 2026).
// philips.com.tr/api/wtb/... ürün koduna (EP5441/50) satıcı mağazaları, fiyatı ve stok durumunu verir.
// Mağaza linki Philips'in tıklama sayacından (click.channelsight.com) geçer: bir kez açılıp mağazanın kendi
// linki (sorgu parametreleri atılmış) kaydedilir. Amazon fiyatı yazılmaz (ortaklık kuralı); yalnız Amazon
// ürün kodu raporlanır. Fiyatlar lib/matching/price-writer.js üzerinden yazılır.
//
// Çözülen mağaza linkleri önbellek dosyasında tutulur (Philips linki -> mağaza linki): her gün yeniden açılıp
// Philips'in sayacına sahte tıklama yazılmaz. GitHub işinde dosya actions/cache ile günden güne taşınır.
//
// Kullanım: node scripts/philips-wtb.mjs [--write] [--limit=20] [--unpriced] [--code=EP5441/50] [--amazon]
//           [--cache=.cache/philips-wtb-links.json]
import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'module';
import fs from 'fs';

const require = createRequire(import.meta.url);
const { upsertPriceAndHistory } = require('../lib/matching/price-writer.js');

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const WRITE = !!args.write;
const LIMIT = Number(args.limit || 20);
const CACHE_FILE = args.cache || '.cache/philips-wtb-links.json';
let linkCache = {};
try { linkCache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch {}
let resolvedNow = 0;

function loadEnv() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) return process.env;
  const env = {};
  for (const l of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const i = l.indexOf('=');
    if (i > 0 && !l.startsWith('#')) env[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^"|"$/g, '');
  }
  return env;
}
const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// Servisteki mağaza adı -> vendors.id. Listede olmayan (Evkur vb.) ve Amazon atlanır.
// Hepsiburada YOK: servisin Hepsiburada fiyatı canlı sayfadan %25-45 düşük çıktı (15 Aralık 2026, 3 örneğin 3'ü:
// XB7151/07 7.719 / gerçek 12.250, XB7150/07 7.169 / 9.499, HX6859/29 2.399 / 4.459) ve Telegram'a sahte indirim düştü.
// MediaMarkt, Teknosa ve Trendyol örnekleri canlıyla aynı ya da çok yakın.
// Vatan'da servisin fiyatı eski kalıyor (26 Aralık 2026: 33 kaydın 13'ü yanlış, 5'i tükenmiş; EP2331/10 20.699 / gerçek 12.999):
// Vatan'ın yalnız linki servisten, fiyatı ve stoğu kendi sayfasından alınır. Sayfa okunamazsa hiçbir şey yazılmaz.
const STORES = { 'MediaMarkt - TR': 5, 'Vatan - TR': 6, 'Teknosa - TR': 8, 'Trendyol - TR': 2 };
const STORE_HOSTS = { 5: 'mediamarkt.com.tr', 6: 'vatanbilgisayar.com', 8: 'teknosa.com', 2: 'trendyol.com' };
const CODE_RE = /\b([A-Z]{2,3}\d{3,5}[A-Z]?)\/(\d{2})\b/;
// Servisin fiyatı yalnız o kodlu ürünün kendisidir: set, hediyeli paket, yedek parça ve "uyumlu" aksesuar
// kartlarına yazılmaz (ör. "FC9323/07 Hepa Filtre Seti" kartına süpürge fiyatı, "FC9332/07 + DST7022" setine
// tek süpürge fiyatı). Başlıkta iki ayrı model kodu varsa da set sayılır.
// Ürünün kendi tanımındaki sözler ("HEPA filtre", "LED başlık", "erkek bakım seti") eleme sebebi değildir.
const PART_RE = /\s\+\s|hediye|yedek|aksesuar|uyumlu|fil[i]?tre seti|tamir seti|teleskobik boru|teleskopik boru|torbası \d|süpürge torbası|deterjan|\bped\b|kumanda sap|orijinal filtre|ön filtre/i;
function isSetOrPart(title) {
  const codes = new Set((title.match(new RegExp(CODE_RE.source, 'g')) || []).map((c) => c.toUpperCase()));
  const otherModel = title.replace(CODE_RE, '').match(/\b[A-Z]{2,3}\d{4}\b/);
  return PART_RE.test(title) || codes.size > 1 || !!otherModel;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Kayıtlı link: sorgu parametreleri (cstrackid, utm, merchantId...) atılır; kalan yol mağazanın ürün sayfasıdır. */
function cleanStoreUrl(u) {
  try { const x = new URL(u); x.search = ''; x.hash = ''; return x.toString(); } catch { return null; }
}

async function resolveBuyUrl(buyURL) {
  if (linkCache[buyURL]) return linkCache[buyURL];
  const r = await fetch(buyURL, { redirect: 'manual', headers: { 'user-agent': UA } });
  const loc = r.headers.get('location');
  resolvedNow++;
  await sleep(300);
  if (loc) linkCache[buyURL] = loc;
  return loc;
}

/** Vatan ürün sayfası -> { price, inStock }; sayfa açılmaz, kod uyuşmaz ya da stok belirsizse null. */
async function vatanOffer(url, code) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return null;
  const html = await r.text();
  const price = Number(html.match(/"ProductPrice":"([\d.]+)"/)?.[1]);
  const live = /schema\.org\/(InStock|InStoreOnly)/.test(html);
  const soldOut = /data-value="Tükendi"/.test(html);
  await sleep(400);
  if (!(price > 0) || live === soldOut || !html.includes(code)) return null;
  return { price, inStock: live };
}

async function wtb(code) {
  const ctn = code.replace('/', '_');
  const r = await fetch(`https://www.philips.com.tr/api/wtb/v1/B2C/tr_TR/online-retailers?product=${ctn}`, { headers: { 'user-agent': UA } });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  const s = j?.wrbresults?.OnlineStoresForProduct?.Stores?.Store;
  if (!s) return [];
  return (Array.isArray(s) ? s : [s]).map((x) => ({
    name: x.name,
    price: Number(String(x.philipsOnlinePrice || '').replace(/[^\d.]/g, '')),
    inStock: x.availability === 'YES',
    buyURL: x.buyURL,
  }));
}

async function philipsProducts() {
  const { data: brands } = await sb.from('brands').select('id,name').ilike('name', 'philips%');
  const brandIds = (brands || []).map((b) => b.id);
  let q = sb.from('products').select('id,title,slug,best_price').in('brand_id', brandIds).is('canonical_id', null);
  if (args.unpriced) q = q.is('best_price', null);
  if (args.code) q = q.ilike('title', `%${args.code}%`);
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q.order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out.filter((p) => CODE_RE.test(p.title) && !isSetOrPart(p.title)).map((p) => ({ ...p, code: p.title.match(CODE_RE).slice(1).join('/') }));
}

const products = (await philipsProducts()).slice(0, LIMIT);
console.log(`${products.length} Philips ürünü (${WRITE ? 'YAZ' : 'deneme, yazılmaz'})`);
const stats = { stores: 0, written: 0, skipped: 0, noOffer: 0 };
for (const p of products) {
  const offers = await wtb(p.code);
  await sleep(400);
  const usable = (offers || []).filter((o) => STORES[o.name] && o.inStock && o.price > 0);
  const amazon = (offers || []).find((o) => o.name.startsWith('Amazon'));
  console.log(`\n${p.code}  ${p.title.slice(0, 60)}  (şimdiki en düşük: ${p.best_price ?? 'yok'})`);
  if (!usable.length) { stats.noOffer++; console.log('  stoklu mağaza yok'); }
  for (const o of usable) {
    const vendorId = STORES[o.name];
    const loc = await resolveBuyUrl(o.buyURL).catch(() => null);
    const url = loc && cleanStoreUrl(loc);
    if (!url || !url.includes(STORE_HOSTS[vendorId])) { console.log(`  ${o.name}: link açılmadı (${loc})`); stats.skipped++; continue; }
    let price = o.price;
    if (vendorId === 6) {
      const page = await vatanOffer(url, p.code).catch(() => null);
      if (!page) { console.log(`  ${o.name}: sayfa okunamadı, yazılmadı`); stats.skipped++; continue; }
      if (!page.inStock) {
        console.log(`  ${o.name}: sayfada tükenmiş`);
        if (WRITE) {
          const { error } = await sb.from('product_prices').update({ in_stock: false }).eq('product_id', p.id).eq('vendor_id', vendorId).eq('product_url', url);
          if (error) console.log(`  HATA ${error.message}`);
        }
        stats.skipped++;
        continue;
      }
      price = page.price;
    }
    stats.stores++;
    let res = '';
    if (WRITE) {
      const r = await upsertPriceAndHistory(sb, p.id, vendorId, price, url, true);
      res = r.success ? (r.skipped || (r.unchanged ? 'aynı' : 'yazıldı')) : `HATA ${r.error}`;
      if (r.success && !r.skipped && !r.unchanged) stats.written++;
    }
    console.log(`  ${o.name.padEnd(16)} ${String(price).padStart(8)} TL  ${url}  ${res}`);
  }
  if (args.amazon && amazon?.inStock) {
    const loc = await resolveBuyUrl(amazon.buyURL).catch(() => null);
    const asin = loc?.match(/\/dp\/([A-Z0-9]{10})/)?.[1];
    if (asin) console.log(`  Amazon kodu: ${asin} (fiyat yazılmaz)`);
  }
}
fs.mkdirSync(CACHE_FILE.replace(/[\\/][^\\/]*$/, '') || '.', { recursive: true });
fs.writeFileSync(CACHE_FILE, JSON.stringify(linkCache));
console.log('\nÖzet:', { ...stats, yeniAcilanLink: resolvedNow, onbellekteLink: Object.keys(linkCache).length });
if (WRITE && products.length >= 20 && stats.stores === 0) { console.error('Hiç mağaza fiyatı okunamadı: servis değişmiş olabilir.'); process.exit(1); }
