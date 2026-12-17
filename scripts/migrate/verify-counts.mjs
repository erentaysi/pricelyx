// Taşıma sonrası: eski ve yeni veritabanında her tablonun satır sayısını karşılaştırır.
// Kullanım: OLD_URL=.. OLD_KEY=.. NEW_URL=.. NEW_KEY=.. node scripts/migrate/verify-counts.mjs
// (KEY = service_role anahtarı)
import { createClient } from '@supabase/supabase-js';
const TABLES = 'admins,affiliate_campaigns,ai_coach_cache,apify_runs,blogs,brands,categories,clicks,feed_cache,feed_cache_parts,feed_sync_logs,instagram_auth,listing_stats,offer_blocklist,price_alerts,price_history,price_reports,prices,product_links,product_prices,product_reviews,products,profiles,rate_limits,search_log,sitemap_queue,social_drop_cache,social_gap_cache,social_posts,stores,telegram_posts,user_favorites,vendor_private,vendor_users,vendors'.split(',');
const env = (k) => { if (!process.env[k]) throw new Error(k + ' eksik'); return process.env[k]; };
const oldDb = createClient(env('OLD_URL'), env('OLD_KEY'), { auth: { persistSession: false } });
const newDb = createClient(env('NEW_URL'), env('NEW_KEY'), { auth: { persistSession: false } });
const count = async (db, t) => { const r = await db.from(t).select('*', { count: 'exact', head: true }); return r.error ? 'HATA ' + r.error.message : r.count; };
let bad = 0;
for (const t of TABLES) {
  const [a, b] = await Promise.all([count(oldDb, t), count(newDb, t)]);
  const ok = a === b;
  if (!ok) bad++;
  console.log((ok ? 'tamam ' : 'FARK  ') + t.padEnd(22) + String(a).padStart(9) + String(b).padStart(9));
}
const users = async (db) => (await db.auth.admin.listUsers({ perPage: 1000 })).data?.users?.length;
const [ua, ub] = await Promise.all([users(oldDb), users(newDb)]);
console.log((ua === ub ? 'tamam ' : 'FARK  ') + 'auth.users'.padEnd(22) + String(ua).padStart(9) + String(ub).padStart(9));
if (ua !== ub) bad++;
console.log(bad ? `\n${bad} farklı tablo var.` : '\nHepsi aynı.');
process.exit(bad ? 1 : 0);
