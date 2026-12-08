/**
 * Koçtaş fiyatları (ReklamAction feed'i): node scripts/feeds/koctas.mjs [--dry-run] [--file yerel.xml]
 *
 * Feed 1,6 GB ve ~1,27 milyon satır (çoğu pazaryeri satıcısı, barkod yok). Tamamını siteye almak yerine
 * yalnızca adı (marka + normalize başlık) sitede fiyatı olan bir ürünle BİREBİR aynı olan satırlar yazılır.
 * Benzer-başlık eşleşmesi burada kullanılmaz: ölçümde renk/model farkı olan ürünleri birleştiriyordu
 * ("Transit Mug Rose Quartz" ≠ "Peach Rose"). Aynı ada birden çok site ürünü denk geliyorsa satır atlanır.
 *
 * GitHub Actions'ta günde bir çalışır (.github/workflows/koctas_sync.yml). Gerekenler:
 * NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY; feed linki vendor_private.feed_url'de.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { createClient } = require('@supabase/supabase-js');
const { normalizeTitle, normalizeBrand } = require(path.join(ROOT, 'lib/matching/product-matching.js'));
const { parseItemBlock } = require(path.join(ROOT, 'lib/feeds/feed-stream.js'));
const { upsertPriceAndHistory } = require(path.join(ROOT, 'lib/matching/price-writer.js'));

const envFile = path.join(ROOT, '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, '');
  }
}
const env = (k) => {
  const v = (process.env[k] || '').trim().replace(/^["']|["']$/g, '');
  if (!v) throw new Error(`${k} tanımlı değil`);
  return v;
};

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const localFile = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;
const UA = 'PiintiBot/1.0 (+https://piinti.com)';

const supabase = createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

/** Eşleşme anahtarı: markanın ilk kelimesi + normalize başlık. Markasız satır eşleşmez. */
export function matchKey(title, brand) {
  const b = normalizeBrand(brand || '');
  const t = normalizeTitle(title || '');
  if (!b || !t) return null;
  return `${b.split(' ')[0]}|${t}`;
}

async function loadSiteIndex() {
  const index = new Map(); // anahtar → ürün id (birden çok ürüne denk gelen anahtar: null)
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('products')
      .select('id, title, brands(name)')
      .is('canonical_id', null)
      .gt('store_count', 0)
      .order('id')
      .range(from, from + 999);
    if (error) throw new Error(`ürünler okunamadı: ${error.message}`);
    for (const p of data) {
      const k = matchKey(p.title, p.brands?.name);
      if (!k) continue;
      index.set(k, index.has(k) && index.get(k) !== p.id ? null : p.id);
    }
    if (data.length < 1000) break;
  }
  return index;
}

async function feedLines(feedUrl) {
  const file = localFile || await downloadFeed(feedUrl);
  return readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
}

// Feed önce diske tamamen indirilir, sonra okunur. Okurken indirmek, yavaş veritabanı yazmaları akışı beklettiği için
// ~14 dakikada sunucunun bağlantıyı koparmasına yol açıyordu (8 Aralık). Kopan indirme 3 kez denenir.
async function downloadFeed(feedUrl) {
  const file = path.join(os.tmpdir(), 'koctas-feed.xml');
  for (let attempt = 1; ; attempt++) {
    try {
      const t = Date.now();
      const res = await fetch(feedUrl, { headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip' }, signal: AbortSignal.timeout(30 * 60_000) });
      if (!res.ok || !res.body) throw new Error(`feed indirilemedi: ${res.status}`);
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(file));
      console.log(`feed indirildi: ${Math.round(fs.statSync(file).size / 1e6)} MB, ${Math.round((Date.now() - t) / 1000)} sn`);
      return file;
    } catch (e) {
      if (attempt >= 3) throw e;
      console.log(`indirme ${attempt}. denemede koptu (${e?.message || e}), yeniden deneniyor`);
      await new Promise((r) => setTimeout(r, 30_000));
    }
  }
}

async function log(vendorId, status, details, processed, rejected) {
  if (dryRun) return;
  await supabase.from('feed_sync_logs').insert({ vendor_id: vendorId, status, error_details: details, items_processed: processed, items_rejected: rejected });
}

async function main() {
  const t0 = Date.now();
  const { data: vendor } = await supabase.from('vendors').select('id').eq('name', 'Koçtaş').maybeSingle();
  if (!vendor) throw new Error('Koçtaş mağaza kaydı yok (migration 20261204120000)');
  const { data: priv } = await supabase.from('vendor_private').select('feed_url').eq('vendor_id', vendor.id).maybeSingle();
  if (!priv?.feed_url && !localFile) throw new Error('Koçtaş feed linki vendor_private.feed_url içinde yok');

  const index = await loadSiteIndex();
  console.log(`site dizini: ${index.size} anahtar`);

  let items = 0, matched = 0, written = 0, skipped = 0, failed = 0;
  let block = null, title = null, brand = null;
  const errors = [];
  for await (const line of await feedLines(priv?.feed_url)) {
    if (line.includes('<item>')) { block = [line]; title = brand = null; continue; }
    if (!block) continue;
    block.push(line);
    let m;
    if (!title && (m = line.match(/<title>(.*)<\/title>/))) title = m[1];
    else if (!brand && (m = line.match(/<g:brand>(.*)<\/g:brand>/))) brand = m[1];
    if (!line.includes('</item>')) continue;
    items++;
    const k = matchKey(title, brand);
    const productId = k ? index.get(k) : null;
    const text = block.join('\n');
    block = null;
    if (!productId) continue;
    matched++;
    const it = parseItemBlock(text);
    if (!it?.url || !it.price) { failed++; continue; }
    if (dryRun) { written++; continue; }
    const r = await upsertPriceAndHistory(supabase, productId, vendor.id, it.price, it.url, it.inStock !== false, {
      originalPrice: it.originalPrice, affiliateUrl: it.affiliateUrl, canonicalResolved: false,
    });
    if (r.skipped) skipped++;
    else if (r.success) written++;
    else { failed++; if (errors.length < 3) errors.push(r.error); }
  }

  const summary = `Koçtaş: ${items} satır okundu, ${matched} birebir eşleşme, ${written} yazıldı, ${skipped} varyant atlandı, ${failed} hata (${Math.round((Date.now() - t0) / 1000)} sn)`;
  console.log(summary + (errors.length ? `\n${errors.join(' | ')}` : ''));
  if (!dryRun) await supabase.from('vendors').update({ last_synced_at: new Date().toISOString() }).eq('id', vendor.id);
  await log(vendor.id, failed ? 'partial_error' : 'success', summary, written, failed);
  if (items < 100_000) throw new Error(`feed beklenenden kısa (${items} satır): yarım indirme olabilir`);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
