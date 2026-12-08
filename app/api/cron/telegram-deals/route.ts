import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { runDeals, sendDailyReel } from '@/lib/telegram/deals';
import C from '@/lib/telegram/config';
import { publishDailyReel } from '@/lib/instagram/publish';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

async function notifyError(message: string) {
  await supabaseAdmin.from('feed_sync_logs').insert({
    vendor_id: null, status: 'error', items_processed: 0, items_rejected: 0,
    error_details: `[telegram-deals] ${message}`.slice(0, 1000),
  });
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;
  await fetch(webhookUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: `🚨 **Telegram indirim kanalı hatası**\n\`${message.slice(0, 1500)}\`` }),
  }).catch(() => {});
}

/**
 * GET /api/cron/telegram-deals   (Vercel cron, saatte bir)
 * Gerçek fiyat düşüşlerini @piinti kanalına gönderir. Kurallar: lib/telegram/config.js.
 * AUTO_SEND kapalıyken yalnız listeyi döndürür (deneme modu).
 * ?dry=1        → göndermeden listele
 * ?preview=1    → 14 gün kuralı olmadan listele (yalnız görmek için)
 * ?send=1&max=1 → elle deneme: AUTO_SEND kapalı olsa da en fazla `max` mesaj gönderir (sınırlar yine geçerli)
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const p = new URL(request.url).searchParams;
  const preview = p.get('preview') === '1';
  const manual = p.get('send') === '1';
  const send = !preview && p.get('dry') !== '1' && (manual || C.AUTO_SEND);
  const max = manual ? Math.max(1, Math.min(Number(p.get('max') || '1'), C.MAX_PER_HOUR)) : Infinity;
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN || null;
    const result = await runDeals(supabaseAdmin, { send, preview, max, token });
    // Günün Reels videosu hazırsa kanala bir kez (yalnız otomatik turda; elle deneme ve listelemede değil).
    // Reels hatası indirim mesajlarını etkilemesin: ayrıca bildirilir.
    let reel = null;
    if (send && !manual) {
      try {
        reel = await sendDailyReel(supabaseAdmin, token);
      } catch (e: any) {
        reel = { sent: false, error: String(e?.message || e) };
        await notifyError(`Reels: ${reel.error}`);
      }
    }
    // Instagram: günün Reels'i bağlı hesaba (kapsayıcı → işleme → yayın; her saat bir adım). Hatası ayrıca bildirilir.
    let instagram = null;
    if (send && !manual) {
      try {
        instagram = await publishDailyReel(supabaseAdmin);
      } catch (e: any) {
        instagram = { step: 'hata', error: String(e?.message || e) };
        await notifyError(`Instagram: ${instagram.error}`);
      }
    }
    return NextResponse.json({ ...result, reel, instagram });
  } catch (e: any) {
    const message = String(e?.message || e);
    await notifyError(message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
