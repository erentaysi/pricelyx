// Dosya deposunu (Storage) eski projeden yeniye kopyalar. Veritabanı dökümü dosyaların kendisini taşımaz.
// Kullanım: OLD_URL=.. OLD_KEY=.. NEW_URL=.. NEW_KEY=.. node scripts/migrate/copy-storage.mjs
import { createClient } from '@supabase/supabase-js';
const env = (k) => { if (!process.env[k]) throw new Error(k + ' eksik'); return process.env[k]; };
const oldDb = createClient(env('OLD_URL'), env('OLD_KEY'), { auth: { persistSession: false } });
const newDb = createClient(env('NEW_URL'), env('NEW_KEY'), { auth: { persistSession: false } });
async function walk(bucket, prefix = '') {
  const { data, error } = await oldDb.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error) throw error;
  const out = [];
  for (const it of data) {
    const path = prefix ? `${prefix}/${it.name}` : it.name;
    if (it.id) out.push(path); else out.push(...await walk(bucket, path));
  }
  return out;
}
const { data: buckets } = await oldDb.storage.listBuckets();
for (const b of buckets) {
  const have = await newDb.storage.getBucket(b.id);
  if (have.error) await newDb.storage.createBucket(b.id, { public: b.public });
  const files = await walk(b.id);
  let n = 0;
  for (const f of files) {
    const { data, error } = await oldDb.storage.from(b.id).download(f);
    if (error) { console.log('İNDİRİLEMEDİ', f, error.message); continue; }
    const up = await newDb.storage.from(b.id).upload(f, data, { upsert: true, contentType: data.type });
    if (up.error) console.log('YÜKLENEMEDİ', f, up.error.message); else n++;
  }
  console.log(`${b.id}: ${n}/${files.length} dosya kopyalandı`);
}
