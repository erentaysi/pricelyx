import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { searchTokens, asBarcode, applySearchTokens, foldTr, rankRows, RANK_LIMIT } from '@/lib/search';
import { correctTokens } from '@/lib/search-correct';
import { brandSlug } from '@/lib/brands';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

const one = (v: any) => (Array.isArray(v) ? v[0] : v);

/**
 * GET /api/search-suggest?q=  Arama kutusu önerileri: en çok mağazada satılan, fiyatı olan 6 ürün.
 * Sonuç yoksa yazım düzeltilip bir daha aranır ("tost mkinesi"). links: sonuçlardaki marka ve kategori sayfaları.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q') || '';
  const tokens = searchTokens(q);
  if (asBarcode(q) || !tokens.length || tokens.join('').length < 2) {
    return NextResponse.json({ items: [] });
  }
  const build = (toks: string[]) => applySearchTokens(
    supabase
      .from('products')
      .select('slug, title, best_price, store_count, brands(name), categories(name, slug)')
      .is('canonical_id', null)
      .not('best_price', 'is', null)
      .not('slug', 'is', null),
    toks, true);
  // Az eşleşme burada sıralanır; sıralamayı veritabanından istemek nadir kelimede zaman aşımına düşüyor (lib/search.ts rankRows).
  const find = async (toks: string[]): Promise<{ data: any[] | null; error: any }> => {
    const few = await build(toks).limit(RANK_LIMIT);
    if (!few.error && few.data.length < RANK_LIMIT) return { data: rankRows(few.data as any[]).slice(0, 6), error: null };
    return build(toks).order('store_count', { ascending: false }).order('best_price', { ascending: true }).limit(6);
  };

  let { data, error } = await find(tokens);
  let corrected: string | undefined;
  if (!data?.length) {
    const fix = correctTokens(tokens);
    if (fix.changed) {
      const again = await find(fix.tokens);
      if (again.data?.length) { ({ data, error } = again); corrected = fix.tokens.join(' '); }
    }
  }
  if (error) return NextResponse.json({ items: [] }, { status: 200 });

  const words = corrected ? corrected.split(' ') : tokens;
  const links: { label: string; href: string }[] = [];
  const add = (label: string, href: string) => { if (!links.some((l) => l.href === href)) links.push({ label, href }); };
  for (const p of (data || []) as any[]) {
    const b = one(p.brands)?.name as string | undefined;
    const c = one(p.categories);
    // Yalnız yazılan kelime marka ya da kategori adının başıysa
    if (b && foldTr(b).startsWith(words.join(' '))) add(`${b} ürünleri`, routes.brand(brandSlug(b)));
    if (c?.slug && words.some((w) => w.length >= 4 && foldTr(c.name).split(/[^a-z0-9]+/).some((n) => n.startsWith(w)))) add(`${c.name} kategorisi`, routes.category(c.slug));
  }
  return NextResponse.json(
    { items: (data || []).map((p: any) => ({ slug: p.slug, title: p.title, price: Number(p.best_price), stores: p.store_count ?? 1 })), links: links.slice(0, 2), corrected },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
  );
}
