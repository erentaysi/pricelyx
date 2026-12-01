import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { verifyAlertSignature } from '@/lib/alerts/notification-providers';

export const dynamic = 'force-dynamic';

function page(title: string, body: string, status = 200) {
  return new NextResponse(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title}</title></head>` +
      `<body style="font-family:Arial,sans-serif;max-width:480px;margin:80px auto;padding:0 24px;color:#0f172a">` +
      `<h1 style="font-size:22px">${title}</h1><p>${body}</p><p><a href="/">Piinti ana sayfa</a></p></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function deactivate(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  const sig = url.searchParams.get('s') || '';
  if (!id || !verifyAlertSignature(id, sig)) {
    return page('Link geçersiz', 'Bu abonelikten çıkma linki geçersiz ya da süresi dolmuş.', 400);
  }
  const { error } = await supabaseAdmin.from('price_alerts').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return page('Bir sorun oluştu', 'Alarm kapatılamadı. Lütfen biraz sonra tekrar deneyin.', 500);
  return page('Alarm kapatıldı', 'Bu ürün için artık fiyat alarmı e-postası almayacaksınız.');
}

// E-postadaki link (GET) ve e-posta istemcilerinin tek tıkla çıkışı (List-Unsubscribe, POST)
export const GET = deactivate;
export const POST = deactivate;
