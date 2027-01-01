import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { internalOrigin } from '@/lib/routes';
// RLS sonrası product_prices/price_history'ye yalnız service role yazabilir.
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { syncVendor, type VendorRow } from '@/lib/feeds/sync-vendor';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export const fetchCache = 'force-no-store';

// Bir mağaza için iş süresi: maxDuration'dan pay bırakılır (log + offset yazımı).
const VENDOR_BUDGET_MS = 240_000;
// Büyük Shopify/sitemap kataloğu tek turda bitmez: aynı gece aynı mağaza en fazla bu kadar tur kaldığı yerden devam eder
// (mağazanın max_rounds değeri varsa o).
const MAX_SHOPIFY_ROUNDS = 8;
// Tek tek okunan mağazalar (Shopify, sitemap) bu kadar paralel şeritte sırayla işlenir: şerit = mağaza id % LANES.
// Aynı mağazaya aynı anda tek şerit gider; farklı mağazalar paralel ilerler.
const LANES = 4;

// Bu sunucuyu reddeden, GitHub'dan okunan mağazalar (.github/workflows/magaza_oku.yml): burada sıraya girmez.
const SKIP_VENDORS = new Set((process.env.SYNC_SKIP_VENDORS || '').split(',').map(Number).filter(Boolean));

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
 * Zamanlama (vercel.json): her gün 03:00 ve 15:00 UTC = Türkiye 06:00 ve 18:00 (Vercel Hobby saat içinde
 * herhangi bir dakikada tetikler). Tam tur ~3 saat sürer; turlar çakışmaz, çakışsa da mağaza kilidi kopyayı durdurur.
 * ?run=evening yalnızca ikinci zamanlamayı ayırt eder, davranış aynıdır.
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

  if (params.get('chain') !== '1') return (await syncOne(Number(vendorParam))).response;

  // Zincir adımı: hemen 202 döner (çağıran adımın başladığını bilir), iş arka planda kendi süre sınırıyla sürer
  // ve bitince sıradakini başlatır. Eskiden çağıran 3 sn sonra bağlantıyı bırakıyordu; bazı adımlar hiç başlamıyor,
  // şerit gece yarıda kalıyordu (2026-12-03: 4 şeridin hepsi 3-5 adımda durdu).
  const vendorId = Number(vendorParam);
  const round = Number(params.get('round') || '1');
  // Kilit: bu mağaza zaten çalışıyorsa (tekrar denenen başlatma, çift tıklama) bu kopya hiçbir şey yapmaz ve zinciri sürdürmez.
  if (!Number.isInteger(vendorId) || !(await claimVendor(vendorId))) {
    await chainLog(vendorId, `kopya adım durduruldu (tur ${round}): mağaza zaten çalışıyor`);
    return NextResponse.json({ accepted: true, duplicate: true, vendor: vendorId, round }, { status: 202 });
  }
  await chainLog(vendorId, `tur ${round} başladı`);
  waitUntil((async () => {
    const { result, maxRounds } = await syncOne(vendorId).finally(() => releaseVendor(vendorId));
    if (result && result.nextOffset > 0 && result.status !== 'skipped' && round < maxRounds) {
      const ok = await continueShopify(request, authHeader, vendorId, round + 1);
      if (!ok) await chainLog(vendorId, `tur ${round + 1} başlatılamadı`);
    } else {
      const next = await startNextShopify(request, authHeader, vendorId, vendorId % LANES);
      if (next && !next.started) await chainLog(vendorId, `sıradaki mağaza (${next.vendorId}) başlatılamadı`);
    }
  })().catch((e) => chainLog(vendorId, `zincir adımı hata: ${e?.message || e}`)));
  return NextResponse.json({ accepted: true, vendor: vendorId, round }, { status: 202 });
}

async function claimVendor(vendorId: number): Promise<boolean> {
  const now = new Date();
  const { data } = await supabase
    .from('vendors')
    .update({ sync_lock_until: new Date(now.getTime() + 295_000).toISOString() })
    .eq('id', vendorId)
    .or(`sync_lock_until.is.null,sync_lock_until.lt.${now.toISOString()}`)
    .select('id');
  return !!data?.length;
}

// Zincir olayları (kopya, başlatılamayan adım, hata) feed_sync_logs'a: Vercel kayıtlarına bakmadan görülebilsin.
async function chainLog(vendorId: number, msg: string) {
  await supabase.from('feed_sync_logs').insert({
    vendor_id: Number.isInteger(vendorId) ? vendorId : null, status: 'chain', items_processed: 0, items_rejected: 0,
    error_details: `[zincir] ${msg}`.slice(0, 1000),
  }).then(() => null, () => null);
}

async function releaseVendor(vendorId: number) {
  await supabase.from('vendors').update({ sync_lock_until: null }).eq('id', vendorId);
}

// Zincirin sonraki adımını başlatır ve başladığını (202) doğrular; olmazsa birkaç kez yeniden dener.
// Üretimde istek veritabanından (pg_net) gider: Vercel kendini zincirleme çağıran fonksiyonu birkaç adım sonra
// "sonsuz döngü" sayıp 508 INFINITE_LOOP_DETECTED ile durduruyordu (2026-12-03).
async function requestViaDb(url: string, authHeader: string): Promise<{ status: number | null; why: string }> {
  const { data: id, error } = await supabase.rpc('chain_http_get', { url, auth: authHeader });
  if (error || id == null) return { status: null, why: `pg_net: ${error?.message || 'kimlik yok'}` };
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 2_000));
    const { data } = await supabase.rpc('chain_http_status', { request_id: id });
    const row = Array.isArray(data) ? data[0] : null;
    if (row) return { status: row.status_code ?? null, why: row.status_code ? `HTTP ${row.status_code}` : `pg_net: ${row.error_msg}` };
  }
  return { status: null, why: 'pg_net: 80 sn içinde yanıt yok' };
}

async function requestDirect(url: string, authHeader: string): Promise<{ status: number | null; why: string }> {
  let failure = '';
  const res = await fetch(url, { headers: { authorization: authHeader }, signal: AbortSignal.timeout(60_000) })
    .catch((e) => { failure = String(e?.cause?.code || e?.name || e?.message || e); return null; });
  if (!res) return { status: null, why: failure };
  return { status: res.status, why: `HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 120)}` };
}

async function handoff(url: string, authHeader: string): Promise<boolean> {
  const viaDb = process.env.VERCEL_ENV === 'production';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const { status, why } = viaDb ? await requestViaDb(url, authHeader) : await requestDirect(url, authHeader);
    if (status === 202) return true;
    await chainLog(Number(new URL(url).searchParams.get('vendor')), `başlatma denemesi ${attempt} olmadı: ${why}`);
    await new Promise((r) => setTimeout(r, attempt * 3_000));
  }
  return false;
}

// Şeritteki sıradaki mağazayı başlatır (başladığı doğrulanır).
async function startNextShopify(request: Request, authHeader: string, afterId: number, lane: number) {
  const { data: all } = await supabase
    .from('vendors')
    .select('id')
    .eq('status', 'approved')
    // tek tek ya da çok turda okunan mağazalar: Shopify, sitemap ve büyük (max_rounds tanımlı) XML feed'leri
    .or('source_type.in.(shopify,sitemap),and(source_type.eq.xml,max_rounds.not.is.null)')
    .gt('id', afterId)
    .order('id');
  const data = (all || []).filter((v) => v.id % LANES === lane && !SKIP_VENDORS.has(v.id)).slice(0, 1);
  if (!data[0]) return null;
  const ok = await handoff(`${internalOrigin(request)}/api/cron/sync-xml?vendor=${data[0].id}&chain=1`, authHeader);
  return { vendorId: data[0].id, started: ok };
}

// Aynı mağazanın bir sonraki turunu başlatır (başladığı doğrulanır).
async function continueShopify(request: Request, authHeader: string, vendorId: number, round: number) {
  return handoff(`${internalOrigin(request)}/api/cron/sync-xml?vendor=${vendorId}&chain=1&round=${round}`, authHeader);
}

async function dispatch(request: Request, authHeader: string) {
  const { data: approved, error } = await supabase
    .from('vendors')
    .select('id, name')
    .eq('status', 'approved')
    .eq('source_type', 'xml')
    .is('max_rounds', null) // büyük feed'ler şeritlerde, turlu çalışır
    .not('xml_feed_url', 'is', null);
  if (error || !approved) return NextResponse.json({ error: 'Satıcılar çekilemedi.' }, { status: 500 });
  const vendors = approved.filter((v) => !SKIP_VENDORS.has(v.id));

  const origin = internalOrigin(request);
  // Her şeridin ilk mağazası başlatılır (başladığı doğrulanır); her adım bitince sıradakini kendisi başlatır.
  const lanes = [];
  for (let lane = 0; lane < LANES; lane++) lanes.push(await startNextShopify(request, authHeader, 0, lane));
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
  // Ürün kartı özetleri (en ucuz fiyat, mağaza sayısı) burada değil, pg_cron 'refresh-product-offers' işiyle yenilenir (API'nin 8 sn sınırına takılıyordu).
  return NextResponse.json({ success: true, results, lanes });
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
      // Mağaza okunabildi: "engellendi" işareti kalkar, eski fiyatları yeniden sayılır (lib/price-utils.ts BLOCKED_VENDOR_MAX_AGE_DAYS).
      ...(result.status === 'success' || result.status === 'partial_error' ? { last_synced_at: new Date().toISOString(), blocked_since: null } : {}),
    })
    .eq('id', vendor.id);
  // Mağaza bizi engelliyor (403/429): ilk engel tarihi yazılır; 7 günden eski fiyatları "en ucuz" hesabına girmez.
  // Turun başında 429/403 ile durdurulan mağaza da engellenmiş sayılır ("skipped", neredeyse hiç sayfa okunamadı):
  // Petlebi 8 Aralık'tan beri her turda 2 sayfadan sonra 429 veriyordu ama işaretlenmediği için eski fiyatı sayılıyordu.
  // Yüzlerce sayfa okuyup sonra sınıra takılan mağaza (Gratis) engellenmiş sayılmaz.
  const blockedAtStart = result.status === 'skipped' && (result.processed || 0) < 10 && /\b(403|429)\b/.test(String(result.error || ''));
  if ((result.status === 'error' || blockedAtStart) && /\b(403|429)\b|forbidden|access denied/i.test(String(result.error || ''))) {
    await supabase.from('vendors').update({ blocked_since: new Date().toISOString() }).eq('id', vendor.id).is('blocked_since', null);
  }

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
