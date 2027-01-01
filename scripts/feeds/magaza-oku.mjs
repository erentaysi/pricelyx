// Yeni sunucuyu reddeden (403) mağazaları başka yerden okur (.github/workflows/magaza_oku.yml).
// İşi sitedeki sync-xml yapar; burada yalnız mağaza mağaza çağrılır.
//   node scripts/feeds/magaza-oku.mjs 55 56 60 73
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const LOCK_MS = 295_000; // sync-xml ile aynı: bir tur en çok 240 sn
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ids = process.argv.slice(2).map(Number);
if (!ids.length || ids.some((n) => !Number.isInteger(n) || n <= 0)) throw new Error('Mağaza numarası ver: magaza-oku.mjs 55 56');
if (existsSync(path.join(ROOT, '.env.local'))) process.loadEnvFile(path.join(ROOT, '.env.local'));
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY eksik');
process.env.CRON_SECRET ||= 'yerel'; // yalnız bu süreç içindeki çağrıda karşılaştırılır
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'next/server') return next('next/server.js', ctx);
    if (!spec.startsWith('@/')) return next(spec, ctx);
    const base = path.join(ROOT, spec.slice(2));
    const file = [base, `${base}.ts`, `${base}.js`].find((f) => path.extname(f) && existsSync(f));
    return next(pathToFileURL(file).href, ctx);
  },
});
const { supabaseAdmin: db } = await import('@/lib/supabase');
const { GET } = await import('@/app/api/cron/sync-xml/route');

async function claim(id) {
  const now = new Date();
  const { data, error } = await db.from('vendors').update({ sync_lock_until: new Date(now.getTime() + LOCK_MS).toISOString() })
    .eq('id', id).or(`sync_lock_until.is.null,sync_lock_until.lt.${now.toISOString()}`).select('id, name, max_rounds');
  if (error) throw new Error(`kilit alınamadı: ${error.message}`);
  return data[0];
}

async function sync(id) {
  for (let round = 1; ; round++) {
    const vendor = await claim(id);
    if (!vendor) return console.log(`${id}: başka bir okuma sürüyor ya da mağaza yok, atlandı`);
    let r;
    try {
      const res = await GET(new Request(`http://yerel/api/cron/sync-xml?vendor=${id}`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }));
      r = await res.json();
    } finally {
      await db.from('vendors').update({ sync_lock_until: null }).eq('id', id);
    }
    console.log(`${vendor.name}: tur ${round} ${r.status || 'hata'}, ${r.processed ?? 0} okundu, ${r.created ?? 0} yeni${r.error ? `, ${r.error}` : ''}`);
    if (r.status !== 'success' && r.status !== 'partial_error') throw new Error(`${vendor.name} okunamadı: ${r.error || r.status}`);
    if (!r.nextOffset || round >= (vendor.max_rounds ?? 8)) return;
  }
}

// Sırayla: veritabanına aynı anda tek mağazanın yükü biner. Biri okunamazsa diğerleri yine denenir.
for (const id of ids) {
  try {
    await sync(id);
  } catch (e) {
    console.error(`::error::${e?.message || e}`);
    process.exitCode = 1;
  }
}
