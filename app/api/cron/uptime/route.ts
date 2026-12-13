import { NextResponse } from 'next/server';
import { runUptime } from '@/lib/monitoring/uptime';
import { SITE_URL } from '@/lib/routes';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 120; // iki yoklama (20 sn) + 45 sn bekleme + Telegram

/**
 * GET /api/cron/uptime   (Vercel cron, 10 dakikada bir)
 * Site düşerse ya da çok yavaşlarsa sahibine Telegram'dan yazar, düzelince haber verir. Veritabanına dokunmaz.
 * ?test=1 → site sağlamken deneme mesajı gönderir.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_OWNER_CHAT_ID?.trim();
  if (!token || !chatId) {
    const missing = [!token && 'TELEGRAM_BOT_TOKEN', !chatId && 'TELEGRAM_OWNER_CHAT_ID'].filter(Boolean).join(', ');
    return NextResponse.json({ error: `Vercel ortam değişkeni eksik: ${missing}` }, { status: 500 });
  }
  try {
    const test = new URL(request.url).searchParams.get('test') === '1';
    return NextResponse.json(await runUptime({ siteUrl: SITE_URL, token, chatId, test }));
  } catch (e: any) {
    const message = String(e?.message || e);
    console.error('[uptime]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
