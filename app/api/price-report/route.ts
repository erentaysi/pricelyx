import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const REASONS = new Set(['price', 'wrong_product', 'out_of_stock', 'broken_link', 'other']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/price-report  { productId, vendorId?, reason, shownPrice?, note?, website? }
 * Ziyaretçinin "yanlış fiyat" bildirimi. Kişisel veri tutulmaz. `website` gizli bir alandır: doluysa bot sayılır.
 * Kötüye kullanıma karşı aynı ürüne günde en çok 20 bildirim alınır.
 */
export async function POST(request: Request) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 }); }

  if (body?.website) return NextResponse.json({ ok: true }); // bot: sessizce yok say
  const productId = String(body?.productId || '');
  const reason = String(body?.reason || '');
  if (!UUID.test(productId) || !REASONS.has(reason)) {
    return NextResponse.json({ error: 'Eksik ya da geçersiz bilgi.' }, { status: 400 });
  }
  const vendorId = Number.isInteger(Number(body?.vendorId)) && Number(body?.vendorId) > 0 ? Number(body.vendorId) : null;
  const shownPrice = Number(body?.shownPrice) > 0 ? Number(body.shownPrice) : null;
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 300) || null : null;

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from('price_reports').select('id', { count: 'exact', head: true })
    .eq('product_id', productId).gte('created_at', since);
  if ((count ?? 0) >= 20) return NextResponse.json({ ok: true, note: 'Bu ürün için bugün yeterince bildirim aldık.' });

  const { error } = await supabaseAdmin.from('price_reports').insert({
    product_id: productId, vendor_id: vendorId, reason, shown_price: shownPrice, note,
  });
  if (error) {
    console.error('[price-report]', error.message);
    return NextResponse.json({ error: 'Bildirim kaydedilemedi, birazdan tekrar dene.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
