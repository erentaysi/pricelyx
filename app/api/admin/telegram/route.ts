import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { userIsAdmin } from '@/lib/admin';
import { runDeals } from '@/lib/telegram/deals';
import C from '@/lib/telegram/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// middleware.ts ile aynı kural: /api yolları middleware'den geçmediği için burada tekrar kontrol edilir.
async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return userIsAdmin(supabase, user);
}

/** GET: gönderilecek liste (gerçek kurallar) + 14 gün kuralı olmadan önizleme + son paylaşımlar. Hiçbir şey göndermez. */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  try {
    const [real, preview, posts] = await Promise.all([
      runDeals(supabaseAdmin, { send: false }),
      runDeals(supabaseAdmin, { send: false, preview: true }),
      supabaseAdmin.from('telegram_posts').select('posted_at, price, avg30, drop_pct, message_id, products(title)').order('posted_at', { ascending: false }).limit(10),
    ]);
    return NextResponse.json({ autoSend: C.AUTO_SEND, real, preview, posts: posts.data || [] });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}

/** POST: tek deneme mesajı (önizleme listesinin 1 numarası). Sessiz saat ve sınırlar geçerli. */
export async function POST() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  try {
    const result = await runDeals(supabaseAdmin, {
      send: true, preview: true, allowPreviewSend: true, max: 1, token: process.env.TELEGRAM_BOT_TOKEN || null,
    });
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
