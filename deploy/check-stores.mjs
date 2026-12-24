/**
 * Taşımadan ÖNCE yeni sunucuda çalıştır: hangi mağazalar bu sunucunun IP'sini reddediyor? Hiçbir şey yazmaz.
 * Mağaza başına tek istek. Adresler basılmaz (feed linklerinde kişisel anahtar var).
 *   node deploy/check-stores.mjs
 */
const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY eksik');
const res = await fetch(`${base}/rest/v1/vendors?select=id,name,xml_feed_url,store_url&status=eq.approved&order=id`, {
  headers: { apikey: key, authorization: `Bearer ${key}` },
});
if (!res.ok) throw new Error(`Mağaza listesi okunamadı: HTTP ${res.status}`);
const vendors = (await res.json()).filter((v) => v.xml_feed_url || v.store_url);
let bad = 0;
const queue = [...vendors];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let v; (v = queue.shift()); ) {
    const status = await fetch(v.xml_feed_url || v.store_url, {
      headers: { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' }, signal: AbortSignal.timeout(20_000),
    }).then(async (r) => { await r.body?.cancel(); return r.status; }).catch((e) => e?.cause?.code || e?.name || 'hata');
    if (status !== 200) { bad++; console.log(`SORUN ${v.id} ${v.name}: ${status}`); }
  }
}));
console.log(`${vendors.length} mağaza denendi, ${vendors.length - bad} tamam, ${bad} sorunlu`);
