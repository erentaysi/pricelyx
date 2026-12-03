import { NextResponse } from 'next/server';
import { generateDailyPost, trDate, type SocialKind } from '@/lib/social/build';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

/**
 * GET /api/cron/social-generate   (Vercel cron, her gün sabah fiyat turundan sonra)
 * Günün sosyal medya gönderisini gerçek fiyatlardan üretir (social_posts).
 * ?date=YYYY-MM-DD&kind=fiyat-farki|fiyat-dususu|rehber&force=1 → elle yeniden üretme.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const p = new URL(request.url).searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(p.get('date') || '') ? p.get('date')! : trDate();
  const kind = (['fiyat-farki', 'fiyat-dususu', 'rehber'] as const).find((k) => k === p.get('kind')) as SocialKind | undefined;
  try {
    const result = await generateDailyPost(date, { force: p.get('force') === '1', kind });
    return NextResponse.json({ date, ...result });
  } catch (e: any) {
    await supabaseAdmin.from('feed_sync_logs').insert({
      vendor_id: null, status: 'error', items_processed: 0, items_rejected: 0,
      error_details: `[social-generate] ${e?.message || e}`.slice(0, 1000),
    });
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
