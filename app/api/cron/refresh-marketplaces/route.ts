import { NextResponse } from 'next/server';
import { selfOrigin } from '@/lib/routes';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import {
  MARKETPLACES,
  selectTargets,
  selectWanted,
  estimateCostUsd,
  trimToBudget,
  webhookSecret,
} from '@/lib/marketplaces/apify-refresh';
import { searchedProductSlugs } from '@/lib/monitoring/google-report';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

const APIFY = 'https://api.apify.com/v2';
const RUN_TIMEOUT_SECS = 3 * 3600;
const RUN_MEMORY_MB = 4096; // ücretsiz planın 8 GB'ı iki run'a yeter

// Google'da aranan tek mağazalı ürünlerden yalnız bu kategoriler tazelenir (14 Aralık 2026 kararı: elektrikli ve elektronik).
const WANTED_CATEGORIES = [
  'bilgisayar-laptop', 'bilgisayar-donanimi', 'kulaklik', 'supurge-temizlik', 'cep-telefonu-aksesuar', 'mutfak-aletleri',
  'elektronik', 'tablet', 'fotograf-kamera', 'kisisel-bakim', 'tv-ses-goruntu-sistemleri', 'akilli-saat-bileklik',
  'beyaz-esya', 'utu-giysi-bakimi', 'oyun-konsollari', 'isitma-sogutma',
];

type Row = { product_id: string; vendor_id: number; product_url: string; last_updated_at: string | null; slug?: string | null; category_id?: number | null };

/**
 * Trendyol/Hepsiburada linkleri (kopya ürünler hariç) ve bu ürünlerin öteki mağaza satırları.
 * Bütün fiyat tablosu okunmaz: 140 bin satırı biner biner okumak 60 saniyeyi aşıyordu (14 Aralık 2026).
 */
async function marketplaceRows(): Promise<Row[]> {
  const ids = Object.keys(MARKETPLACES).map(Number);
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('product_prices')
      .select('product_id, vendor_id, product_url, last_updated_at, products!inner(canonical_id, slug, category_id)')
      .in('vendor_id', ids)
      .neq('product_url', '')
      .is('products.canonical_id', null)
      .order('id')
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of (data || []) as any[]) {
      rows.push({ product_id: r.product_id, vendor_id: r.vendor_id, product_url: r.product_url, last_updated_at: r.last_updated_at, slug: r.products.slug, category_id: r.products.category_id });
    }
    if (!data || data.length < 1000) break;
  }
  const products = Array.from(new Set(rows.map((r) => r.product_id)));
  const chunks: string[][] = [];
  for (let i = 0; i < products.length; i += 100) chunks.push(products.slice(i, i + 100));
  for (let i = 0; i < chunks.length; i += 5) {
    const results = await Promise.all(chunks.slice(i, i + 5).map((c) => supabase
      .from('product_prices')
      .select('product_id, vendor_id, product_url, last_updated_at')
      .in('product_id', c)
      .not('vendor_id', 'in', `(${ids.join(',')})`)
      .neq('product_url', '')));
    for (const { data, error } of results) {
      if (error) throw new Error(error.message);
      rows.push(...((data || []) as Row[]));
    }
  }
  return rows;
}

async function wantedTargets(rows: Row[], selected: Record<number, string[]>) {
  const [clientId, clientSecret, refreshToken] = ['GOOGLE_REPORT_CLIENT_ID', 'GOOGLE_REPORT_CLIENT_SECRET', 'GOOGLE_REPORT_REFRESH_TOKEN']
    .map((k) => process.env[k]?.trim() || '');
  if (!clientId || !clientSecret || !refreshToken) throw new Error('GOOGLE_REPORT_* tanımlı değil');
  const [impressions, cats] = await Promise.all([
    searchedProductSlugs({ clientId, clientSecret, refreshToken }),
    supabase.from('categories').select('id').in('slug', WANTED_CATEGORIES),
  ]);
  if (cats.error) throw new Error(cats.error.message);
  return selectWanted(rows, impressions, new Set((cats.data || []).map((c) => c.id)), selected);
}

/** Her sonucu (atlandı, bütçe, hata, başlatıldı) kayda yazar: sessiz kalan tur olmasın. */
async function logOutcome(status: 'success' | 'error' | 'skipped', details: unknown) {
  await supabase.from('feed_sync_logs').insert({
    vendor_id: null, status, items_processed: 0, items_rejected: 0,
    error_details: `[apify-refresh] ${typeof details === 'string' ? details : JSON.stringify(details)}`.slice(0, 2000),
  });
}

/**
 * GET /api/cron/refresh-marketplaces   (Vercel cron, haftada bir: ayın 5, 12, 20 ve 27'si)
 * Karşılaştırılan ürünlerin ve Google'da aranan elektronik ürünlerin Trendyol/Hepsiburada linklerini Apify'a verir. Apify bitince sonuçları
 * /api/apify/webhook'a gönderir; fiyat, stok ve puan orada yazılır.
 * Kalan Apify kredisine sığan kadar link gönderir, kredi bittiyse başlatmaz. Ücretsiz kredi (5 $) bir tam tura ve biraz fazlasına yeter; haftalık tam tur için ücretli paket (19 $) gerekir. ?dry=1 → yalnızca kaç link ve tahmini maliyeti döndürür.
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

  let targets: Record<number, string[]>;
  let wantedCount = 0;
  try {
    const rows = await marketplaceRows();
    targets = selectTargets(rows);
    // Aranan elektronik ürünler ek paydır: Google okunamazsa ana liste yine tazelenir.
    const wanted = await wantedTargets(rows, targets).catch(async (e) => {
      await logOutcome('error', `Google'da aranan ürünler okunamadı, ana liste sürüyor: ${e?.message || e}`);
      return {} as Record<number, string[]>;
    });
    for (const [vid, urls] of Object.entries(wanted)) {
      targets[Number(vid)] = [...urls, ...targets[Number(vid)]]; // bütçe yetmezse sondakiler kesilir: aranan ürünler önde
      wantedCount += urls.length;
    }
  } catch (e: any) {
    await logOutcome('error', String(e?.message || e));
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
  let estimate = estimateCostUsd(targets);
  const count = () => ({ ...Object.fromEntries(Object.entries(targets).map(([v, u]) => [MARKETPLACES[Number(v)].name, u.length])), arananEk: wantedCount });
  let counts = count();

  const auth = { Authorization: `Bearer ${token}` };
  const limitsRes = await fetch(`${APIFY}/users/me/limits`, { headers: auth }).catch(() => null);
  const limits = limitsRes ? await limitsRes.json().catch(() => null) : null;
  const used = Number(limits?.data?.current?.monthlyUsageUsd ?? NaN);
  const max = Number(limits?.data?.limits?.maxMonthlyUsageUsd ?? NaN);
  if (!Number.isFinite(used) || !Number.isFinite(max)) {
    await logOutcome('error', { msg: 'Apify harcama bilgisi okunamadı', http: limitsRes?.status ?? null, apify: limits?.error?.type ?? null, counts, estimate });
    return NextResponse.json({ error: 'Apify harcama bilgisi okunamadı; başlatılmadı.', counts, estimate }, { status: 502 });
  }
  const fullEstimateUsd = estimate;
  targets = trimToBudget(targets, used, max);
  estimate = estimateCostUsd(targets);
  counts = count();
  const budget = { usedUsd: Math.round(used * 100) / 100, maxUsd: max, estimateUsd: estimate, fullEstimateUsd };
  if (new URL(request.url).searchParams.get('dry') === '1') return NextResponse.json({ dry: true, counts, budget });
  if (!Object.values(targets).some((u) => u.length)) {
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
