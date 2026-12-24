import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { userIsAdmin } from '@/lib/admin';
import { PERIODS, loadClicks, periodDays, summarizeClicks } from '@/lib/click-stats';

export const dynamic = 'force-dynamic';

/** GET ?gun=7|30|90&ben=1 : mağaza tıklama özeti. ben=1: yöneticinin bu tarayıcıdan yaptığı tıklamalar da sayılır. */
export async function GET(request: NextRequest) {
  // /api yolları middleware'den geçmediği için yetki burada kontrol edilir.
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!(await userIsAdmin(supabase, user))) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });

  const params = request.nextUrl.searchParams;
  const asked = Number(params.get('gun'));
  const days = periodDays(PERIODS.includes(asked) ? asked : 30);
  const ownSession = params.get('ben') === '1' ? null : request.cookies.get('piinti_session')?.value;
  try {
    return NextResponse.json(summarizeClicks(await loadClicks(supabaseAdmin, days[0]), days, ownSession));
  } catch (e: any) {
    console.error('[admin/clicks]', e.message);
    return NextResponse.json({ error: 'Tıklamalar okunamadı.' }, { status: 500 });
  }
}
