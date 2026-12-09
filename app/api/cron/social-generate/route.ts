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
  // Veritabanı sabah fiyat turu sırasında zaman aşımına düşebiliyor (7, 8 ve 9 Aralık'ta gönderi üretilemedi):
  // 45 sn içinde birkaç kez denenir. Yine olmazsa 13:00 TR'deki yedek cron tekrar dener (vercel.json).
  const started = Date.now();
  let lastError: any;
  for (let attempt = 1; attempt <= 4 && Date.now() - started < 45_000; attempt++) {
    try {
      const result = await generateDailyPost(date, { force: p.get('force') === '1', kind });
      return NextResponse.json({ date, attempt, ...result });
    } catch (e: any) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
  {
    const e = lastError;
    await supabaseAdmin.from('feed_sync_logs').insert({
      vendor_id: null, status: 'error', items_processed: 0, items_rejected: 0,
      error_details: `[social-generate] ${e?.message || e}`.slice(0, 1000),
    });
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
