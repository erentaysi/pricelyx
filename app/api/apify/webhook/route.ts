import { NextResponse } from 'next/server';
import { internalOrigin } from '@/lib/routes';
import { timingSafeEqual } from 'crypto';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { upsertPriceAndHistory } from '@/lib/matching/price-writer';
import { MARKETPLACES, mapItem, missedLinks, stockAfterMiss, urlKey, webhookSecret } from '@/lib/marketplaces/apify-refresh';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 300;

const APIFY = 'https://api.apify.com/v2';

const HEPSIBURADA = 3;

/**
 * Sorunsuz biten Hepsiburada turunda sonuç gelmeyen linklerin stoğu: ilk seferde bilinmiyor, ikincide stokta yok.
 * Fiyat ve tarih değişmez. Tur başladıktan sonra başka yoldan güncellenen satıra dokunulmaz.
 */
async function markMissedStock(run: any, auth: Record<string, string>): Promise<number> {
  const get = (path: string) => fetch(`${APIFY}/${path}`, { headers: auth, signal: AbortSignal.timeout(40_000) })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const input = await get(`key-value-stores/${run.defaultKeyValueStoreId}/records/INPUT`);
  const requested: string[] = (Array.isArray(input?.startUrls) ? input.startUrls : []).map((u: any) => (typeof u === 'string' ? u : u?.url)).filter(Boolean);
  if (!requested.length || !run.startedAt) return 0;
  const items: any[] = [];
  for (;;) {
    const page = await get(`datasets/${run.defaultDatasetId}/items?clean=1&fields=url,source_context&offset=${items.length}&limit=2000`);
    if (!Array.isArray(page)) return 0; // eksik liste ile "gelmedi" denmez
    items.push(...page);
    if (page.length < 2000) break;
  }
  const missed = missedLinks(requested, items);
  let changed = 0;
  for (let i = 0; i < missed.length; i += 50) {
    const { data: rows } = await supabase.from('product_prices').select('id, in_stock')
      .eq('vendor_id', HEPSIBURADA).in('product_url', missed.slice(i, i + 50)).lt('last_updated_at', run.startedAt);
    for (const next of [null, false] as const) {
      const ids = (rows || []).filter((r) => r.in_stock !== false && stockAfterMiss(r.in_stock) === next).map((r) => r.id);
      if (!ids.length) continue;
      const { data: upd } = await supabase.from('product_prices').update({ in_stock: next })
        .in('id', ids).lt('last_updated_at', run.startedAt).select('id');
      changed += upd?.length || 0;
    }
  }
  return changed;
}

function authorized(request: Request): boolean {
  const expected = webhookSecret(process.env.CRON_SECRET);
  const got = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!expected || !got) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * POST /api/apify/webhook?vendor=2|3   (Apify, run bitince)
 * Apify webhook'u 30 sn içinde cevap bekler, yoksa yeniden dener. Bu yüzden hemen 202 döner ve asıl işi
 * kendi süre sınırıyla çalışan GET ?run=... isteğine bırakır.
 */
export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  const url = new URL(request.url);
  const vendorId = Number(url.searchParams.get('vendor'));
  const body = await request.json().catch(() => null);
  const runId: string | undefined = body?.resource?.id;
  if (!MARKETPLACES[vendorId] || !runId || !/^[A-Za-z0-9]+$/.test(runId)) {
    return NextResponse.json({ error: 'Geçersiz mağaza ya da run.' }, { status: 400 });
  }
  await fetch(`${internalOrigin(request)}/api/apify/webhook?vendor=${vendorId}&run=${runId}`, {
    headers: { authorization: request.headers.get('authorization') || '' },
    signal: AbortSignal.timeout(3_000),
  }).catch(() => null); // cevabı beklenmez; o istek kendi başına sürer
  return NextResponse.json({ accepted: true, runId }, { status: 202 });
}

/**
 * GET /api/apify/webhook?vendor=2|3&run=ID → run'ın sonuçlarını yazar (yeni ürün açmaz, yalnızca gönderdiğimiz linkler).
 * Kaldığı yerden devam eder: ilerleme apify_runs.next_offset'te tutulur. Süre dolmadan durur, kendini yeniden çağırır;
 * o da olmazsa günlük /api/cron/apify-reconcile devam ettirir. Bitmiş run ikinci kez işlenmez.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  const t0 = Date.now();
  const reqUrl = new URL(request.url);
  const params = reqUrl.searchParams;
  const vendorId = Number(params.get('vendor'));
  const runId = params.get('run') || '';
  const mp = MARKETPLACES[vendorId];
  const token = process.env.APIFY_API_TOKEN;
  if (!mp || !token) return NextResponse.json({ error: 'Geçersiz mağaza ya da APIFY_API_TOKEN yok.' }, { status: 400 });
  if (!/^[A-Za-z0-9]+$/.test(runId)) return NextResponse.json({ error: 'Run kimliği yok.' }, { status: 400 });

  // Defter kaydı (cron'un başlatmadığı bir run gelirse de kaydedilir)
  await supabase.from('apify_runs').upsert({ run_id: runId, vendor_id: vendorId }, { onConflict: 'run_id', ignoreDuplicates: true });
  const { data: ledger } = await supabase.from('apify_runs').select('*').eq('run_id', runId).single();
  if (!ledger) return NextResponse.json({ error: 'Run defteri okunamadı.' }, { status: 500 });
  if (ledger.status !== 'started') return NextResponse.json({ already: ledger.status, runId });

  // Run'ı Apify'dan kendimiz okuruz (gövdedeki veriye güvenmeyiz).
  const auth = { Authorization: `Bearer ${token}` };
  const run = await fetch(`${APIFY}/actor-runs/${runId}`, { headers: auth }).then((r) => r.json()).catch(() => null);
  const status: string | undefined = run?.data?.status;
  const datasetId = run?.data?.defaultDatasetId;
  const costUsd = Number(run?.data?.usageTotalUsd ?? NaN);
  if (!status) return NextResponse.json({ error: "Run Apify'dan okunamadı." }, { status: 502 });
  // Yarıda kalan run (bellek yetmedi, süre doldu, durduruldu) da parası ödenmiş sonuçlar içerir: onlar da yazılır.
  const ENDED = ['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'];
  if (!ENDED.includes(status)) return NextResponse.json({ waiting: status, runId }, { status: 409 });
  if (!datasetId) {
    await supabase.from('apify_runs').update({
      status: 'failed', finished_at: new Date().toISOString(), note: `Apify: ${status}, sonuç yok`,
      cost_usd: Number.isFinite(costUsd) ? costUsd : null,
    }).eq('run_id', runId);
    return NextResponse.json({ failed: status, runId });
  }
  const partialNote = status === 'SUCCEEDED' ? null : `Apify: ${status}; yarıda kalan run'ın sonuçları yazıldı`;

  // Bu mağazanın linkli fiyat satırları: link → ürün
  const byKey = new Map<string, { product_id: string; product_url: string }>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from('product_prices')
      .select('product_id, product_url')
      .eq('vendor_id', vendorId)
      .neq('product_url', '')
      .order('id')
      .range(from, from + 999);
    if (!data?.length) break;
    for (const r of data) byKey.set(urlKey(r.product_url), r);
    if (data.length < 1000) break;
  }

  const stats = {
    items: ledger.items, updated: ledger.updated, unmatched: ledger.unmatched,
    rejected: ledger.rejected, ratings: ledger.ratings,
  };
  const PAGE = 500;
  let offset: number = ledger.next_offset;
  let finished = false;
  let readError = false;
  while (true) {
    if (Date.now() - t0 > 200_000) break; // süre sınırına (300 sn) gelmeden dur, kalan sonraki çağrıya
    const items = await fetch(`${APIFY}/datasets/${datasetId}/items?clean=1&offset=${offset}&limit=${PAGE}`, { headers: auth })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!Array.isArray(items)) { readError = true; break; } // okunamadı: ilerleme kaydedilir, sonra tekrar denenir
    if (items.length === 0) { finished = true; break; }
    stats.items += items.length;

    const work = items.map((it: any) => async () => {
      const m = mapItem(vendorId, it);
      if (!m) { stats.rejected++; return; }
      const row = byKey.get(m.key);
      if (!row) { stats.unmatched++; return; }
      // Link değişmez (affiliate linki ve geçmiş aynı satırda kalsın)
      const res = await upsertPriceAndHistory(supabase, row.product_id, vendorId, m.price, row.product_url, m.inStock, {
        originalPrice: m.originalPrice,
        sellerName: m.seller,
        shippingInfo: m.shipping,
      });
      if (res.success) stats.updated++; else stats.rejected++;
      if (m.rating) {
        // Kaynaklı puan: başka mağazanın daha çok değerlendirmeli puanı varsa o korunur.
        const { data: upd } = await supabase
          .from('products')
          .update(m.rating)
          .eq('id', res.productId || row.product_id)
          .or(`rating_source.is.null,rating_source.eq.${mp.name},reviews_count.lt.${m.rating.reviews_count}`)
          .select('id');
        if (upd?.length) stats.ratings++;
      }
    });
    for (let i = 0; i < work.length; i += 8) await Promise.all(work.slice(i, i + 8).map((f) => f().catch(() => { stats.rejected++; })));
    offset += items.length;
    // Her sayfadan sonra ilerleme kaydı: kesilirse aynı sayfalar tekrar işlenmez
    await supabase.from('apify_runs').update({ ...stats, next_offset: offset }).eq('run_id', runId);
    if (items.length < PAGE) { finished = true; break; }
  }

  if (!finished) {
    if (!readError) {
      // Devamı için kendini yeniden çağır (cevabı beklenmez); olmazsa günlük kurtarma cron'u devam eder.
      await fetch(`${internalOrigin(request)}/api/apify/webhook?vendor=${vendorId}&run=${runId}`, {
        headers: { authorization: request.headers.get('authorization') || '' },
        signal: AbortSignal.timeout(3_000),
      }).catch(() => null);
    }
    return NextResponse.json({ partial: true, vendor: mp.name, next_offset: offset, ...stats });
  }

  const { data: closed } = await supabase.from('apify_runs').update({
    ...stats, next_offset: offset, status: 'done', finished_at: new Date().toISOString(),
    cost_usd: Number.isFinite(costUsd) ? costUsd : null, note: partialNote,
  }).eq('run_id', runId).eq('status', 'started').select('run_id');
  // Defteri kapatan istek yapar: aynı tur iki kez sayılıp "bilinmiyor" hemen "stokta yok"a dönmesin
  const missedStock = closed?.length && vendorId === HEPSIBURADA && status === 'SUCCEEDED'
    ? await markMissedStock(run.data, auth).catch(() => 0) : 0;
  await supabase.from('feed_sync_logs').insert({
    vendor_id: vendorId,
    status: stats.updated > 0 ? 'success' : 'error',
    error_details: `${partialNote ? partialNote + '. ' : ''}Apify tazeleme: ${stats.items} sonuç, ${stats.updated} fiyat, ${stats.ratings} puan, ${stats.unmatched} eşleşmeyen link${missedStock ? `, ${missedStock} sonuçsuz linkin stoğu güncellendi` : ''}`,
    items_processed: stats.updated,
    items_rejected: stats.rejected + stats.unmatched,
  });
  return NextResponse.json({ vendor: mp.name, ...stats, missedStock });
}
