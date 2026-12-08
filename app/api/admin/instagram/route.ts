import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { userIsAdmin } from '@/lib/admin';
import { whoAmI } from '@/lib/instagram/publish';

export const dynamic = 'force-dynamic';

async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return userIsAdmin(supabase, user);
}

/** GET: bağlı hesap (anahtar asla dönmez) ve bugünkü Instagram durumu. */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  const [{ data: auth }, { data: posts }] = await Promise.all([
    supabaseAdmin.from('instagram_auth').select('username, expires_at, updated_at').eq('id', 1).maybeSingle(),
    supabaseAdmin.from('social_posts').select('post_date, video_url, ig_container_id, ig_media_id, ig_error, telegram_message_id')
      .order('post_date', { ascending: false }).limit(5),
  ]);
  return NextResponse.json({ account: auth || null, posts: posts || [] });
}

/** POST { token }: Meta panelinde üretilen uzun süreli anahtarı doğrular ve kaydeder. */
export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  const { token } = await request.json().catch(() => ({ token: '' }));
  const clean = String(token || '').trim();
  if (clean.length < 50) return NextResponse.json({ error: 'Anahtar eksik ya da kısa görünüyor.' }, { status: 400 });
  try {
    const me = await whoAmI(clean);
    const { error } = await supabaseAdmin.from('instagram_auth').upsert({
      id: 1, access_token: clean, ig_user_id: me.igUserId, username: me.username,
      expires_at: new Date(Date.now() + 59 * 86_400_000).toISOString(), updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, username: me.username, accountType: me.accountType });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 400 });
  }
}
