// Yeni sunucuyu reddeden mağazanın sayfasını Supabase'den okur (lib/xml-security.ts çağırır, STORE_READER_HOSTS).
// Yalnız service role anahtarıyla ve yalnız aşağıdaki mağazalar için çalışır; botun açık kimliğiyle istek atar.
// Mağazanın yanıt kodu (403, 429, yönlendirme) aynen döner: mağaza reddederse okuma durur.
// verify_jwt AÇIK kalmalı: anahtarın imzasını Supabase doğrular, burada yalnız rolüne bakılır.
const HOSTS = new Set(['www.itopya.com', 'www.englishhome.com']);

function isService(req: Request): boolean {
  try {
    const part = (req.headers.get('authorization') || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part)).role === 'service_role';
  } catch { return false; }
}

Deno.serve(async (req: Request) => {
  if (!isService(req)) return new Response('Yetkisiz erişim', { status: 401 });
  let target: URL;
  try { target = new URL(new URL(req.url).searchParams.get('url') || ''); } catch { return new Response('Geçersiz adres', { status: 400 }); }
  if (target.protocol !== 'https:' || target.port || !HOSTS.has(target.hostname)) return new Response('İzinsiz adres', { status: 400 });
  try {
    const res = await fetch(target, {
      redirect: 'manual',
      signal: AbortSignal.timeout(50_000),
      headers: { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' },
    });
    const headers = new Headers({ 'content-type': 'text/plain; charset=utf-8' });
    for (const h of ['location', 'retry-after']) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(res.body, { status: res.status, headers });
  } catch (e) {
    return new Response(`Mağaza cevap vermedi: ${(e as Error)?.name}`, { status: 504 });
  }
});
