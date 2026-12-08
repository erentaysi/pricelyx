import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { userIsAdmin } from '@/lib/admin';
import { generateDailyPost, trDate } from '@/lib/social/build';
import { igCaption } from '@/lib/instagram/publish';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return userIsAdmin(supabase, user);
}

/** GET: son 5 sosyal gönderi (tarih, tür, video, Instagram açıklaması). */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  const { data, error } = await supabaseAdmin.from('social_posts')
    .select('id, post_date, kind, title, video_url, reel_caption').order('post_date', { ascending: false }).limit(5);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const posts = (data || []).map(({ reel_caption, ...p }: any) => ({ ...p, caption: igCaption({ ...p, reel_caption }) }));
  return NextResponse.json({ today: trDate(), posts });
}

/** POST: bugünün gönderisini üretir (cron ile aynı iş). Bugün zaten varsa dokunmaz. */
export async function POST() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  try {
    return NextResponse.json(await generateDailyPost(trDate()));
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
