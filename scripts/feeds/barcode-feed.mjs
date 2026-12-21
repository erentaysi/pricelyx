/**
 * Büyük ReklamAction feed'leri için barkodla fiyat yazma: node scripts/feeds/barcode-feed.mjs --vendor="D&R" [--dry-run] [--file yerel.xml]
 *
 * Feed'in tamamı siteye alınmaz, ürün açılmaz: yalnızca barkodu (g:gtin) sitede fiyatı olan bir ürünle aynı olan
 * satırlar yazılır. D&R'ın 160 bin satırının çoğu kitap; 21 Ara ölçümünde 69 elektronik ürün eşleşti.
 * Aynı barkod birden çok site ürününde varsa satır atlanır (hangisi olduğu belli değil).
 *
 * GitHub Actions'ta günde bir çalışır (.github/workflows/barcode_feeds_sync.yml). Gerekenler:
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
const opt = (name) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  if (a) return a.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : null;
};
const dryRun = args.includes('--dry-run');
const localFile = opt('file');
const vendorName = opt('vendor');
const minItems = Number(opt('min-items') || 10_000); // daha kısa feed: yarım indirme sayılır
const UA = 'PiintiBot/1.0 (+https://piinti.com)';

/** Barkod anahtarı: baştaki sıfırlar atılır (EAN-13 / UPC-12 / GTIN-14 aynı ürün). */
export const barcodeKey = (b) => {
  const s = String(b || '').trim().replace(/^0+/, '');
  return /^\d{8,14}$/.test(s) ? s : null;
};

const COLORS = ['siyah', 'beyaz', 'mavi', 'kırmızı', 'yeşil', 'pembe', 'mor', 'gri', 'bej', 'sarı', 'turuncu', 'lacivert', 'krem', 'gümüş', 'altın'];
const colorsIn = (t) => COLORS.filter((c) => new RegExp(`(^|[^a-zçğıöşü])${c}([^a-zçğıöşü]|$)`).test(String(t || '').toLocaleLowerCase('tr')));
/** İki başlık farklı renk söylüyorsa (bej ↔ siyah) barkod yanlış girilmiş demektir: yazılmaz (21 Ara, JBL Tune 530BT). */
export const colorConflict = (a, b) => {
  const x = colorsIn(a), y = colorsIn(b);
  return x.length > 0 && y.length > 0 && !x.some((c) => y.includes(c));
};

const supabase = createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

async function loadBarcodeIndex() {
  const index = new Map(); // barkod → { id, title } (birden çok ürüne denk gelen barkod: null)
  let lastId = null;
  for (;;) {
    let q = supabase
      .from('products')
      .select('id, barcode, title')
      .is('canonical_id', null)
      .gt('store_count', 0)
      .not('barcode', 'is', null)
      .order('id')
      .limit(1000);
    if (lastId) q = q.gt('id', lastId);
    const { data, error } = await q;
    if (error) throw new Error(`ürünler okunamadı: ${error.message}`);
    for (const p of data) {
      const k = barcodeKey(p.barcode);
      if (k) index.set(k, index.has(k) && index.get(k)?.id !== p.id ? null : { id: p.id, title: p.title });
    }
    if (data.length < 1000) break;
    lastId = data[data.length - 1].id;
  }
  return index;
}

async function downloadFeed(feedUrl, slug) {
  const file = path.join(os.tmpdir(), `${slug}-feed.xml`);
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

async function main() {
  if (!vendorName) throw new Error('--vendor="Mağaza adı" gerekli');
  const t0 = Date.now();
  const { data: vendor } = await supabase.from('vendors').select('id').eq('name', vendorName).maybeSingle();
  if (!vendor) throw new Error(`${vendorName} mağaza kaydı yok`);
  const { data: priv } = await supabase.from('vendor_private').select('feed_url').eq('vendor_id', vendor.id).maybeSingle();
  if (!priv?.feed_url && !localFile) throw new Error(`${vendorName} feed linki vendor_private.feed_url içinde yok`);

  const index = await loadBarcodeIndex();
  console.log(`site dizini: ${index.size} barkod`);

  const file = localFile || await downloadFeed(priv.feed_url, `vendor-${vendor.id}`);
  const lines = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });

  let items = 0, matched = 0, written = 0, skipped = 0, noPrice = 0, conflicts = 0, failed = 0;
  const seen = new Set();
  const errors = [];
  let block = null, gtin = null;
  for await (const line of lines) {
    if (line.includes('<item>')) { block = [line]; gtin = null; continue; }
    if (!block) continue;
    block.push(line);
    let m;
    if (!gtin && (m = line.match(/<g:gtin>\s*([^<]*?)\s*<\/g:gtin>/))) gtin = m[1];
    if (!line.includes('</item>')) continue;
    items++;
    const key = barcodeKey(gtin);
    const hit = key ? index.get(key) : null;
    const productId = hit?.id;
    const text = block.join('\n');
    block = null;
    if (!productId || seen.has(productId)) continue; // aynı ürünün ikinci satırı yazılmaz
    matched++;
    const it = parseItemBlock(text);
    if (!it?.url || !/[1-9]/.test(String(it.price || ''))) { noPrice++; continue; } // D&R bazı ürünlerde fiyatı boş bırakıyor ("TRY")
    if (colorConflict(it.title, hit.title)) { conflicts++; continue; }
    seen.add(productId);
    if (dryRun) { written++; continue; }
    const r = await upsertPriceAndHistory(supabase, productId, vendor.id, it.price, it.url, it.inStock !== false, {
      originalPrice: it.originalPrice, affiliateUrl: it.affiliateUrl, canonicalResolved: true,
    });
    if (r.skipped) skipped++;
    else if (r.success) written++;
    else { failed++; if (errors.length < 3) errors.push(r.error); }
  }

  const summary = `${vendorName}: ${items} satır okundu, ${matched} barkod eşleşmesi, ${written} yazıldı, ${noPrice} fiyatsız, ${conflicts} renk çelişkisi, ${skipped} atlandı, ${failed} hata (${Math.round((Date.now() - t0) / 1000)} sn)`;
  console.log(summary + (errors.length ? `\n${errors.join(' | ')}` : ''));
  if (!dryRun) {
    await supabase.from('vendors').update({ last_synced_at: new Date().toISOString() }).eq('id', vendor.id);
    await supabase.from('feed_sync_logs').insert({ vendor_id: vendor.id, status: failed ? 'partial_error' : 'success', error_details: summary, items_processed: written, items_rejected: failed });
  }
  if (items < minItems) throw new Error(`feed beklenenden kısa (${items} satır): yarım indirme olabilir`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
