import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { userIsAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

// middleware.ts ile aynı kural: /api yolları middleware'den geçmediği için burada tekrar kontrol edilir.
async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return userIsAdmin(supabase, user);
}

/** GET ?status=open|resolved|rejected : son 100 bildirim, ürün ve mağaza bilgisiyle. */
export async function GET(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  const status = new URL(request.url).searchParams.get('status') || 'open';
  const { data, error } = await supabaseAdmin
    .from('price_reports')
    .select('id, reason, shown_price, note, status, created_at, vendor_id, products(id, title, slug, best_price), vendors(name)')
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data || [] });
}

/** PATCH { id, status: 'resolved' | 'rejected' | 'open' } */
export async function PATCH(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const id = Number(body?.id);
  const status = String(body?.status || '');
  if (!id || !['resolved', 'rejected', 'open'].includes(status)) {
    return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 });
  }
  const { error } = await supabaseAdmin
    .from('price_reports')
    .update({ status, resolved_at: status === 'open' ? null : new Date().toISOString() })
    .eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
