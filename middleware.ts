import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { userIsAdmin } from '@/lib/admin';
import { selfOrigin } from '@/lib/routes';

// Middleware yalnızca oturum gerektiren yollarda çalışır (bkz. config.matcher).
// Eskiden ürün, kategori, blog, görsel, robots.txt ve sitemap dahil her istekte çalışıp Supabase oturumunu
// yeniliyordu; bu Vercel Active CPU'sunu gereksiz tüketiyordu.
// - Güvenlik başlıkları next.config.mjs headers() ile tüm sayfalara eklenir.
// - HTTP -> HTTPS yönlendirmesini Vercel kendisi yapar.
// - Navbar, favori butonu gibi istemci bileşenleri oturumu tarayıcıdaki Supabase client'ı ile yeniler.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next();

  // Sunucu tarafında oturum okuyan sayfalar (profil, giriş, auth callback, admin) için çerezleri yenile
  const { supabaseResponse, user, supabase } = await updateSession(request, response);
  response = supabaseResponse;

  // Admin Koruması
  if (request.nextUrl.pathname.startsWith('/admin')) {
    if (!user) {
      return NextResponse.redirect(new URL('/satici/basvuru', selfOrigin(request)));
    }
    // Yetki: admin@piinti.com ya da public.admins tablosundaki kullanıcı (lib/admin.ts)
    if (!(await userIsAdmin(supabase, user))) {
      return NextResponse.redirect(new URL('/', selfOrigin(request)));
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/profil/:path*',
    '/hesabim/:path*',
    '/giris/:path*',
    '/auth/:path*',
    '/satici/:path*',
  ],
};
