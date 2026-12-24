import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { selfOrigin } from '@/lib/routes';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = selfOrigin(request);
  const code = searchParams.get('code');
  // Yalnız site içi yol: "@baska.com" ya da "//baska.com" ile dışarı yönlendirme yapılamasın.
  const nextParam = searchParams.get('next');
  const next = nextParam && /^\/(?![\/\\])/.test(nextParam) ? nextParam : '/hesabim';

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Hata durumunda kullanıcıyı giriş sayfasına yönlendir
  return NextResponse.redirect(`${origin}/giris?hata=1`);
}
