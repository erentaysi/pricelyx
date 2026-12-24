import { NextResponse } from 'next/server';
import { internalOrigin } from '@/lib/routes';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { webhookSecret } from '@/lib/marketplaces/apify-refresh';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

// Apify run verisini (dataset) ücretsiz planda ~7 gün saklar; bundan eski açık run'lar kurtarılamaz.
const MAX_AGE_DAYS = 6;

/**
 * GET /api/cron/apify-reconcile   (Vercel cron, her gün)
 * Parası ödenip verisi siteye yazılmamış Apify run'larını bulur ve webhook işleyicisine kaldığı yerden devam ettirir.
 * Webhook hiç gelmediyse, yarıda kesildiyse ya da site o an kapalıysa veri böylece kaybolmaz.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString();
  // Saklama süresi geçmiş açık run'lar: kurtarılamaz, açıkça işaretlenir
  const { data: expired } = await supabase
    .from('apify_runs')
    .update({ status: 'failed', finished_at: new Date().toISOString(), note: 'Veri süresinde işlenemedi (Apify saklama süresi doldu).' })
    .eq('status', 'started')
    .lt('started_at', cutoff)
    .select('run_id');

  const { data: open, error } = await supabase
    .from('apify_runs')
    .select('run_id, vendor_id, next_offset')
    .eq('status', 'started')
    .gte('started_at', cutoff)
    .order('started_at');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const origin = internalOrigin(request);
  const hook = webhookSecret(cronSecret);
  const results: Record<string, unknown> = {};
  for (const r of open || []) {
    // Her run kendi süre sınırıyla işlenir; cevabı beklenmez (uzun sürebilir), devamını işleyici kendisi çağırır.
    const res = await fetch(`${origin}/api/apify/webhook?vendor=${r.vendor_id}&run=${r.run_id}`, {
      headers: { authorization: `Bearer ${hook}` },
      signal: AbortSignal.timeout(5_000),
    }).then((x) => x.status).catch(() => 'devam ediyor');
    results[r.run_id] = { from_offset: r.next_offset, response: res };
  }
  return NextResponse.json({ resumed: results, expired: (expired || []).map((e) => e.run_id) });
}
