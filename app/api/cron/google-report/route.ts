import { NextResponse } from 'next/server';
import { buildGoogleReport, searchedProductPages } from '@/lib/monitoring/google-report';
import { refreshSearchedProducts } from '@/lib/monitoring/searched-products';
import { supabaseAdmin } from '@/lib/supabase';
import { ownerTelegram } from '@/lib/monitoring/uptime';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

const NAMES = [
  'TELEGRAM_BOT_TOKEN', 'TELEGRAM_OWNER_CHAT_ID', 'GOOGLE_REPORT_CLIENT_ID', 'GOOGLE_REPORT_CLIENT_SECRET',
  'GOOGLE_REPORT_REFRESH_TOKEN', 'GOOGLE_REPORT_GA_PROPERTY',
] as const;

/**
 * GET /api/cron/google-report   (Vercel cron, çarşamba 09:15 TR)
 * Haftalık Google raporunu sahibine Telegram'dan atar; hazırlanamazsa sebebini yazar. ?dry=1 → göndermeden metni döner.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const env = Object.fromEntries(NAMES.map((k) => [k, process.env[k]?.trim() || ''])) as Record<(typeof NAMES)[number], string>;
  const missing = NAMES.filter((k) => !env[k]);
  if (missing.length) return NextResponse.json({ error: `Vercel ortam değişkeni eksik: ${missing.join(', ')}` }, { status: 500 });

  const send = (text: string) =>
    ownerTelegram(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_OWNER_CHAT_ID)('sendMessage', { text, disable_web_page_preview: true });
  const dry = new URL(request.url).searchParams.get('dry') === '1';
  try {
    const text = await buildGoogleReport({
      clientId: env.GOOGLE_REPORT_CLIENT_ID, clientSecret: env.GOOGLE_REPORT_CLIENT_SECRET,
      refreshToken: env.GOOGLE_REPORT_REFRESH_TOKEN, gaProperty: env.GOOGLE_REPORT_GA_PROPERTY,
    });
    if (!dry) await send(text);
    // İç link listesi haftada bir yenilenir; hata raporu bozmaz, eski liste kalır.
    if (!dry) {
      try {
        const pages = await searchedProductPages({ clientId: env.GOOGLE_REPORT_CLIENT_ID, clientSecret: env.GOOGLE_REPORT_CLIENT_SECRET, refreshToken: env.GOOGLE_REPORT_REFRESH_TOKEN });
        await refreshSearchedProducts(supabaseAdmin, pages);
      } catch (e: any) {
        console.error('[google-report] çok aranan ürün listesi yenilenemedi:', e?.message || e);
      }
    }
    return NextResponse.json({ sent: !dry, text });
  } catch (e: any) {
    const message = String(e?.message || e);
    console.error('[google-report]', message);
    if (!dry) await send(`⚠️ Haftalık Google raporu hazırlanamadı: ${message.slice(0, 500)}`).catch(() => {});
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
