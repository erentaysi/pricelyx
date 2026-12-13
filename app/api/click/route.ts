import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { buildOutboundLink } from '@/lib/affiliate';
import { isRateLimited, isBotUserAgent, isFromOwnSite } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/click {productId, vendorId}: mağaza linkine tıklama istatistiği (OutboundLink sendBeacon ile gönderir).
 * Kullanıcı bu isteği beklemez; yalnız gerçekten var olan fiyat satırları sayılır.
 */
export async function POST(request: NextRequest) {
  let body: any = null;
  try { body = await request.json(); } catch { /* bozuk gövde */ }
  const productId = String(body?.productId || '');
  const vendorId = Number(body?.vendorId);
  if (!UUID_RE.test(productId) || !Number.isInteger(vendorId)) return new NextResponse(null, { status: 204 });

  const userAgent = request.headers.get('user-agent') || '';
  // Botlar, sitemizden gelmeyen istekler ve aynı IP'den dakikada 30'u aşan tıklamalar istatistiğe yazılmaz.
  if (isBotUserAgent(userAgent) || !isFromOwnSite(request) || (await isRateLimited('git', request, 30, 60))) return new NextResponse(null, { status: 204 });

  const { data: row } = await supabase
    .from('product_prices')
    .select('product_url, affiliate_url, vendors(name)')
    .eq('product_id', productId)
    .eq('vendor_id', vendorId)
    .limit(1)
    .maybeSingle();
  if (!row) return new NextResponse(null, { status: 204 });

  const vendorRel = (row as any).vendors;
  const vendorName = (Array.isArray(vendorRel) ? vendorRel[0]?.name : vendorRel?.name) || 'Bilinmiyor';
  const { isAffiliate } = buildOutboundLink(vendorName, row.product_url || '', { productAffiliateUrl: row.affiliate_url });

  let sessionId = request.cookies.get('piinti_session')?.value;
  const isNewSession = !sessionId;
  if (!sessionId) sessionId = uuidv4();

  const { error } = await supabase.from('clicks').insert({
    product_id: productId,
    vendor_id: vendorId,
    user_agent: userAgent,
    referrer: request.headers.get('referer') || '',
    session_id: sessionId,
    is_affiliate: isAffiliate,
  });
  if (error) console.error('[click] kayıt hatası:', error.message);

  const res = new NextResponse(null, { status: 204 });
  if (isNewSession) {
    res.cookies.set('piinti_session', sessionId, {
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
  }
  return res;
}
