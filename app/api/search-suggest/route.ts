import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { searchTokens, asBarcode } from '@/lib/search';

export const dynamic = 'force-dynamic';

/** GET /api/search-suggest?q=  Arama kutusu önerileri: en çok mağazada satılan, fiyatı olan 6 ürün. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q') || '';
  const tokens = searchTokens(q);
  if (asBarcode(q) || !tokens.length || tokens.join('').length < 2) {
    return NextResponse.json({ items: [] });
  }
  let query = supabase
    .from('products')
    .select('slug, title, best_price, store_count')
    .is('canonical_id', null)
    .not('best_price', 'is', null)
    .not('slug', 'is', null);
  for (const t of tokens) query = query.ilike('search_norm', `%${t}%`);
  const { data, error } = await query
    .order('store_count', { ascending: false })
    .order('best_price', { ascending: true })
    .limit(6);
  if (error) return NextResponse.json({ items: [] }, { status: 200 });
  return NextResponse.json(
    { items: (data || []).map((p) => ({ slug: p.slug, title: p.title, price: Number(p.best_price), stores: p.store_count ?? 1 })) },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
  );
}
