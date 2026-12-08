import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase';
import { buildWeeklyDropsPost } from '@/lib/blog/weekly-drops';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/cron/blog-weekly   (Vercel cron, pazartesi 08:00 TR)
 * Haftanın fiyatı düşen ürünlerinden blog yazısı üretir (lib/blog/weekly-drops.ts). Haftada bir yazı: aynı haftanın
 * yazısı varsa dokunmaz. Yeterli gerçek düşüş yoksa yazı yayınlanmaz.
 * ?dry=1 → kaydetmeden yazıyı döndürür.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const dry = new URL(request.url).searchParams.get('dry') === '1';
  try {
    const { post, reason, candidates } = await buildWeeklyDropsPost(supabaseAdmin);
    if (!post) return NextResponse.json({ published: false, reason, candidates });
    if (dry) return NextResponse.json({ published: false, dry: true, post });

    const { data: exists } = await supabaseAdmin.from('blogs').select('slug').eq('slug', post.slug).maybeSingle();
    if (exists) return NextResponse.json({ published: false, reason: 'bu haftanın yazısı zaten var', slug: post.slug });

    const { productCount, ...row } = post;
    const { error } = await supabaseAdmin.from('blogs').insert({ ...row, published_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    revalidatePath('/blog');
    return NextResponse.json({ published: true, slug: post.slug, products: productCount });
  } catch (e: any) {
    console.error('[blog-weekly]', e);
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
