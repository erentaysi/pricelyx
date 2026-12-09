import { NextResponse } from 'next/server';
import { runHealthChecks, emailHealthReport } from '@/lib/monitoring/health';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

/**
 * GET /api/cron/health-check   (Vercel cron: 13:45 ve 20:30 TR)
 * Gönderi, video, fiyat güncellemesi, cron hataları, GitHub işleri ve ana sayfaları kontrol eder;
 * sorun varsa destek kutusuna tek e-posta gönderir.
 * ?run=evening → videoyu da kontrol eder. ?dry=1 → e-posta göndermez, yalnız sonucu döner.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const p = new URL(request.url).searchParams;
  const checks = await runHealthChecks({ evening: p.get('run') === 'evening' });
  const emailed = p.get('dry') === '1' ? false : await emailHealthReport(checks);
  return NextResponse.json({ ok: checks.every((c) => c.ok), emailed, checks });
}
