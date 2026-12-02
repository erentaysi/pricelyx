import { NextResponse } from 'next/server';
import { selfOrigin } from '@/lib/routes';
// RLS sonrası product_prices/price_history'ye yalnız service role yazabilir.
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { syncVendor, type VendorRow } from '@/lib/feeds/sync-vendor';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export const fetchCache = 'force-no-store';

// Bir mağaza için iş süresi: maxDuration'dan pay bırakılır (log + offset yazımı).
const VENDOR_BUDGET_MS = 250_000;
// Büyük Shopify/sitemap kataloğu tek turda bitmez: aynı gece aynı mağaza en fazla bu kadar tur kaldığı yerden devam eder
// (mağazanın max_rounds değeri varsa o).
const MAX_SHOPIFY_ROUNDS = 8;
// Tek tek okunan mağazalar (Shopify, sitemap) bu kadar paralel şeritte sırayla işlenir: şerit = mağaza id % LANES.
// Aynı mağazaya aynı anda tek şerit gider; farklı mağazalar paralel ilerler.
const LANES = 4;

async function notifyDiscord(message: string) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: `🚨 **Piinti B2B Sistem Uyarısı** 🚨\n${message}` }),
    });
  } catch (err) {
    console.error('Discord webhook gönderilemedi:', err);
  }
}

const VENDOR_COLS = 'id, name, source_type, xml_feed_url, store_url, sync_offset, sitemap_filter, default_category_id, max_rounds';

/**
 * GET /api/cron/sync-xml                    → dağıtıcı. Her mağaza ayrı bir istekte (kendi süre sınırıyla) işlenir:
 *   - XML mağazaları paralel,
 *   - Shopify mağazaları SIRAYLA: her biri bitince bir sonrakini başlatır (?chain=1), Shopify'a aynı anda tek istek gider.
 * GET /api/cron/sync-xml?vendor=12          → yalnızca o mağazayı işler.
 */
export async function GET(request: Request) {
  const secretKey = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (!secretKey || authHeader !== `Bearer ${secretKey}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const vendorParam = params.get('vendor');
  if (!vendorParam) return dispatch(request, authHeader);

  const { response, result, maxRounds } = await syncOne(Number(vendorParam));
  if (params.get('chain') === '1') {
    const round = Number(params.get('round') || '1');
    if (result && result.nextOffset > 0 && result.status !== 'skipped' && round < maxRounds) {
      await continueShopify(request, authHeader, Number(vendorParam), round + 1);
    } else {
      await startNextShopify(request, authHeader, Number(vendorParam), Number(vendorParam) % LANES);
    }
  }
  return response;
}

// Sıradaki Shopify mağazasını başlatır. wait=false: cevabı beklenmez (o istek kendi süre sınırıyla ayrı çalışır).
// wait=true: dağıtıcı ilk mağazayı sonuna kadar bekler; böylece bağlantı kesilince iptal edilse bile en az bir mağaza işlenir.
async function startNextShopify(request: Request, authHeader: string, afterId: number, lane: number, wait = false) {
  const { data: all } = await supabase
    .from('vendors')
    .select('id')
    .eq('status', 'approved')
    // tek tek ya da çok turda okunan mağazalar: Shopify, sitemap ve büyük (max_rounds tanımlı) XML feed'leri
    .or('source_type.in.(shopify,sitemap),and(source_type.eq.xml,max_rounds.not.is.null)')
    .gt('id', afterId)
    .order('id');
  const data = (all || []).filter((v) => v.id % LANES === lane).slice(0, 1);
  if (!data[0]) return null;
  const origin = selfOrigin(request);
  const res = await fetch(`${origin}/api/cron/sync-xml?vendor=${data[0].id}&chain=1`, {
    headers: { authorization: authHeader },
    signal: AbortSignal.timeout(wait ? 290_000 : 3_000),
  }).catch(() => null); // wait=false: 3 sn sonra bırakılır; zincirdeki istek kendi başına sürer
  return wait && res ? await res.json().catch(() => ({ vendorId: data[0].id })) : data[0].id;
}

// Aynı Shopify mağazasının bir sonraki turunu başlatır (cevabı beklenmez; o istek kendi süre sınırıyla çalışır).
async function continueShopify(request: Request, authHeader: string, vendorId: number, round: number) {
  const origin = selfOrigin(request);
  await fetch(`${origin}/api/cron/sync-xml?vendor=${vendorId}&chain=1&round=${round}`, {
    headers: { authorization: authHeader },
    signal: AbortSignal.timeout(3_000),
  }).catch(() => null);
}

async function dispatch(request: Request, authHeader: string) {
  const { data: vendors, error } = await supabase
    .from('vendors')
    .select('id, name')
    .eq('status', 'approved')
    .eq('source_type', 'xml')
    .is('max_rounds', null) // büyük feed'ler şeritlerde, turlu çalışır
    .not('xml_feed_url', 'is', null);
  if (error || !vendors) return NextResponse.json({ error: 'Satıcılar çekilemedi.' }, { status: 500 });

  const origin = selfOrigin(request);
  // İlk Shopify mağazası XML mağazalarıyla paralel ve sonuna kadar beklenir; o da sıradakini başlatır.
  // Her şeridin ilk mağazası; 0. şerit sonuna kadar beklenir (bağlantı kesilse de en az bir mağaza işlenir).
  const shopifyFirst = startNextShopify(request, authHeader, 0, 0, true);
  for (let lane = 1; lane < LANES; lane++) await startNextShopify(request, authHeader, 0, lane);
  const settled = await Promise.allSettled(
    vendors.map(async (v) => {
      const res = await fetch(`${origin}/api/cron/sync-xml?vendor=${v.id}`, {
        headers: { authorization: authHeader },
        signal: AbortSignal.timeout(290_000),
      });
      return res.json();
    })
  );
  const results = settled.map((s, i) =>
    s.status === 'fulfilled' ? s.value : { vendor: vendors[i].name, status: 'error', error: String(s.reason) }
  );
  const shopifyResult = await shopifyFirst;
  // Ürün kartlarındaki "N mağazada / en ucuz" özetleri: 30 günü geçip bayatlayan fiyatlar da düşsün.
  const { data: offersUpdated } = await supabase.rpc('refresh_all_product_offers');
  return NextResponse.json({ success: true, results, shopifyFirst: shopifyResult, offersUpdated });
}

async function syncOne(vendorId: number) {
  if (!Number.isInteger(vendorId)) return { response: NextResponse.json({ error: 'Geçersiz mağaza.' }, { status: 400 }), result: null, maxRounds: 0 };

  const { data: vendor } = await supabase
    .from('vendors')
    .select(VENDOR_COLS)
    .eq('id', vendorId)
    .eq('status', 'approved')
    .maybeSingle<VendorRow>();
  if (!vendor) return { response: NextResponse.json({ error: 'Onaylı mağaza bulunamadı.' }, { status: 404 }), result: null, maxRounds: 0 };

  const { data: brandRows } = await supabase.from('brands').select('id, name');
  const result = await syncVendor(supabase, vendor, {
    deadline: Date.now() + VENDOR_BUDGET_MS,
    brandsCache: brandRows || [],
  });

  await supabase
    .from('vendors')
    .update({
      sync_offset: result.nextOffset,
      ...(result.status === 'success' || result.status === 'partial_error' ? { last_synced_at: new Date().toISOString() } : {}),
    })
    .eq('id', vendor.id);

  if (result.status === 'error') {
    await notifyDiscord(
      `**Mağaza:** ${vendor.name}\n**Hata:** \`${result.error}\`\n**Zaman:** \`${new Date().toISOString()}\`\nLütfen ilgili satıcının feed'ini kontrol edin veya hesabı \`suspended\` durumuna çekin.`
    );
  }

  await supabase.from('feed_sync_logs').insert({
    vendor_id: vendor.id,
    status: result.status,
    error_details: result.error ?? '',
    items_processed: result.processed,
    items_rejected: result.rejected,
  });

  return { response: NextResponse.json(result), result, maxRounds: vendor.max_rounds ?? MAX_SHOPIFY_ROUNDS };
}
