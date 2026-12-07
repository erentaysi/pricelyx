import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 150;

/**
 * GET /api/cron/refresh-sitemap   (Vercel cron, günde bir, gece senkronundan önce)
 * Ürün site haritasının listesini yeniler (sitemap_products_mv). Parçalar bu listeden anında okunur,
 * veritabanı yoğunken bile 503 dönmez.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }
  const { data, error } = await supabaseAdmin.rpc('refresh_sitemap_products');
  if (error) {
    await supabaseAdmin.from('feed_sync_logs').insert({
      vendor_id: null, status: 'error', items_processed: 0, items_rejected: 0,
      error_details: `[refresh-sitemap] ${error.message}`.slice(0, 1000),
    });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ products: data });
}
