import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { extractIdFromSlug } from '@/lib/utils';
import { routes, selfOrigin } from '@/lib/routes';

// Eski /urun/<baslik>-<uuid> adresleri -> kalıcı /urunler/<slug>.
// page.tsx + ISR ile permanentRedirect statik üretimde 200 + meta refresh dönüyordu;
// route handler gerçek 308 döner. CDN yanıtı önbelleğe alır, fonksiyon nadiren çalışır.
const REDIRECT_CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const actualId = extractIdFromSlug(params.id);

  const { data: product } = actualId
    ? await supabase.from('products').select('slug').eq('id', actualId).maybeSingle()
    : { data: null };

  if (!product?.slug) {
    return new NextResponse('Ürün bulunamadı', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': 'noindex',
        'Cache-Control': 'public, s-maxage=3600',
      },
    });
  }

  return new NextResponse(null, {
    status: 308,
    headers: {
      Location: new URL(routes.product(product.slug), selfOrigin(request)).toString(),
      'Cache-Control': REDIRECT_CACHE,
    },
  });
}
