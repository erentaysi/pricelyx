import { NextResponse } from 'next/server';
import { selfOrigin } from '@/lib/routes';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import {
  MARKETPLACES,
  selectTargets,
  estimateCostUsd,
  fitsBudget,
  webhookSecret,
} from '@/lib/marketplaces/apify-refresh';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

const APIFY = 'https://api.apify.com/v2';
const RUN_TIMEOUT_SECS = 3 * 3600;
const RUN_MEMORY_MB = 4096; // ücretsiz planın 8 GB'ı iki run'a yeter

/** Her sonucu (atlandı, bütçe, hata, başlatıldı) kayda yazar: sessiz kalan tur olmasın. */
async function logOutcome(status: 'success' | 'error' | 'skipped', details: unknown) {
  await supabase.from('feed_sync_logs').insert({
    vendor_id: null, status, items_processed: 0, items_rejected: 0,
    error_details: `[apify-refresh] ${typeof details === 'string' ? details : JSON.stringify(details)}`.slice(0, 2000),
  });
}

/**
 * GET /api/cron/refresh-marketplaces   (Vercel cron, ayda 2 kez)
 * Karşılaştırılan ürünlerin Trendyol/Hepsiburada linklerini Apify'a verir. Apify bitince sonuçları
 * /api/apify/webhook'a gönderir; fiyat, stok ve puan orada yazılır.
 * Aylık Apify bütçesini aşacaksa hiç başlatmaz. ?dry=1 → yalnızca kaç link ve tahmini maliyeti döndürür.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const token = process.env.APIFY_API_TOKEN;
  if (!token) {
    await logOutcome('skipped', 'APIFY_API_TOKEN tanımlı değil.');
    return NextResponse.json({ skipped: 'APIFY_API_TOKEN tanımlı değil.' });
  }

  // Linkli fiyatlar (kopya ürünler hariç)
  const rows: Array<{ product_id: string; vendor_id: number; product_url: string; last_updated_at: string | null }> = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('product_prices')
      .select('product_id, vendor_id, product_url, last_updated_at, products!inner(canonical_id)')
      .neq('product_url', '')
      .is('products.canonical_id', null)
      .order('id')
      .range(from, from + 999);
    if (error) {
      await logOutcome('error', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data?.length) break;
    for (const r of data as any[]) rows.push({ product_id: r.product_id, vendor_id: r.vendor_id, product_url: r.product_url, last_updated_at: r.last_updated_at });
    if (data.length < 1000) break;
  }

  const targets = selectTargets(rows);
  const estimate = estimateCostUsd(targets);
  const counts = Object.fromEntries(Object.entries(targets).map(([v, u]) => [MARKETPLACES[Number(v)].name, u.length]));

  const auth = { Authorization: `Bearer ${token}` };
  const limitsRes = await fetch(`${APIFY}/users/me/limits`, { headers: auth }).catch(() => null);
  const limits = limitsRes ? await limitsRes.json().catch(() => null) : null;
  const used = Number(limits?.data?.current?.monthlyUsageUsd ?? NaN);
  const max = Number(limits?.data?.limits?.maxMonthlyUsageUsd ?? NaN);
  if (!Number.isFinite(used) || !Number.isFinite(max)) {
    await logOutcome('error', { msg: 'Apify harcama bilgisi okunamadı', http: limitsRes?.status ?? null, apify: limits?.error?.type ?? null, counts, estimate });
    return NextResponse.json({ error: 'Apify harcama bilgisi okunamadı; başlatılmadı.', counts, estimate }, { status: 502 });
  }
  const budget = { usedUsd: Math.round(used * 100) / 100, maxUsd: max, estimateUsd: estimate };
  if (new URL(request.url).searchParams.get('dry') === '1') return NextResponse.json({ dry: true, counts, budget });
  if (!fitsBudget(used, max, estimate)) {
    await logOutcome('skipped', { msg: 'Aylık Apify bütçesi yetmiyor', counts, budget });
    return NextResponse.json({ skipped: 'Aylık Apify bütçesi yetmiyor; bu tur atlandı.', counts, budget });
  }

  const origin = selfOrigin(request);
  const hookSecret = webhookSecret(cronSecret);
  const started: Record<string, string> = {};
  for (const [vid, urls] of Object.entries(targets)) {
    if (!urls.length) continue;
    const mp = MARKETPLACES[Number(vid)];
    const webhooks = Buffer.from(JSON.stringify([{
      // Yarıda kalan run'ların sonuçları da işlenir (bellek / süre sınırı)
      eventTypes: ['ACTOR.RUN.SUCCEEDED', 'ACTOR.RUN.FAILED', 'ACTOR.RUN.TIMED_OUT', 'ACTOR.RUN.ABORTED'],
      requestUrl: `${origin}/api/apify/webhook?vendor=${vid}`,
      headersTemplate: JSON.stringify({ Authorization: `Bearer ${hookSecret}` }),
    }])).toString('base64');
    const input = Number(vid) === 2
      ? { startUrls: urls, limit: urls.length, enrich_data: false, getReviews: false, getQna: false }
      : { startUrls: urls, limit: urls.length, enrich_data: false, get_reviews: false, get_qna: false };
    const maxCharge = Math.max(1, Math.ceil(urls.length * mp.costPerItemUsd * 1.5));
    const res = await fetch(
      // İlk denemede Trendyol 1 saatlik varsayılan süreye, Hepsiburada belleğe takıldı (~10 link/dk): 3 saat, 4 GB
      `${APIFY}/acts/${mp.actor}/runs?maxItems=${urls.length}&maxTotalChargeUsd=${maxCharge}&timeout=${RUN_TIMEOUT_SECS}&memory=${RUN_MEMORY_MB}&webhooks=${encodeURIComponent(webhooks)}`,
      { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(input) }
    );
    const j = await res.json().catch(() => null);
    started[mp.name] = res.ok ? j?.data?.id : `hata ${res.status}`;
    // Defter: verisi siteye yazılana kadar takip edilir (webhook gelmezse günlük kurtarma cron'u işler)
    if (res.ok && j?.data?.id) {
      await supabase.from('apify_runs').insert({ run_id: j.data.id, vendor_id: Number(vid), kind: 'refresh', urls: urls.length });
    }
  }
  await logOutcome(Object.values(started).some((v) => !v || String(v).startsWith('hata')) ? 'error' : 'success', { started, counts, budget });
  return NextResponse.json({ started, counts, budget });
}
