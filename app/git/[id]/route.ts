import { NextRequest, NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { selfOrigin } from '@/lib/routes';
import { buildOutboundLink } from '@/lib/affiliate';
import { v4 as uuidv4 } from 'uuid';
import { isRateLimited, isBotUserAgent, isFromOwnSite } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const productId = params.id;
  const searchParams = request.nextUrl.searchParams;
  const vendorIdParam = searchParams.get('vendor');

  // ── Parametre Doğrulama ───────────────────────────────────────────────────
  if (!productId || !vendorIdParam) {
    console.error('[git/redirect] Eksik parametre:', { productId, vendorIdParam });
    return NextResponse.redirect(
      new URL(`/hata?kod=eksik-parametre`, selfOrigin(request)),
      307
    );
  }

  const vendorIdInt = parseInt(vendorIdParam, 10);
  if (isNaN(vendorIdInt)) {
    console.error('[git/redirect] Geçersiz vendor_id:', vendorIdParam);
    return NextResponse.redirect(
      new URL(`/hata?kod=gecersiz-vendor`, selfOrigin(request)),
      307
    );
  }

  // ── Fiyat + Satıcı Kaydını Çek ───────────────────────────────────────────
  // product_prices.affiliate_url: ürüne özel ortaklık linki (varsa öncelikli).
  // Fiyat satırı ve mağaza adı tek sorguda: kullanıcı mağazaya beklemeden gitsin (eskiden 3 ardışık sorgu, ~1 sn).
  const { data: priceData, error: priceError } = await supabase
    .from('product_prices')
    .select('vendor_id, product_url, affiliate_url, vendors(name)')
    .eq('product_id', productId)
    .eq('vendor_id', vendorIdInt)
    .limit(1)
    .single();

  if (priceError || !priceData) {
    console.error('[git/redirect] product_prices kaydı bulunamadı:', {
      productId,
      vendorId: vendorIdInt,
      error: priceError?.message,
    });
    // Kullanıcıya anasayfaya sessizce atmak yerine açıklayıcı hata sayfası göster
    return NextResponse.redirect(
      new URL(`/hata?kod=magaza-bulunamadi&urun=${productId}`, selfOrigin(request)),
      307
    );
  }

  const productUrl = priceData.product_url;

  if (!productUrl || !productUrl.startsWith('http')) {
    console.error('[git/redirect] Geçersiz product_url:', productUrl);
    return NextResponse.redirect(
      new URL(`/hata?kod=gecersiz-url&urun=${productId}`, selfOrigin(request)),
      307
    );
  }

  const vendorRel = (priceData as any).vendors;
  const vendorName = (Array.isArray(vendorRel) ? vendorRel[0]?.name : vendorRel?.name) || 'Bilinmiyor';
  const { url: finalUrl, isAffiliate: isAff } = buildOutboundLink(vendorName, productUrl, {
    productAffiliateUrl: priceData.affiliate_url,
  });

  // ── Click Tracking ────────────────────────────────────────────────────────
  let sessionId = request.cookies.get('piinti_session')?.value;
  let isNewSession = false;
  if (!sessionId) {
    sessionId = uuidv4();
    isNewSession = true;
  }

  const userAgent = request.headers.get('user-agent') || '';
  const referrer = request.headers.get('referer') || '';

  // Tıklama kaydı yönlendirmeden SONRA arka planda (waitUntil: Vercel yanıt gittikten sonra da bitirir).
  // Botlar, sitemizden gelmeyen istekler ve aynı IP'den dakikada 30'u aşan tıklamalar istatistiğe yazılmaz; kullanıcı yine mağazaya gider.
  waitUntil((async () => {
    if (isBotUserAgent(userAgent) || !isFromOwnSite(request) || (await isRateLimited('git', request, 30, 60))) return;
    const { error: clickErr } = await supabase.from('clicks').insert({
      product_id: productId,
      vendor_id: priceData.vendor_id,
      user_agent: userAgent,
      referrer: referrer,
      session_id: sessionId,
      is_affiliate: isAff,
    });
    if (clickErr) console.error('[git/redirect] Click kaydı hatası:', clickErr.message);
  })());

  // ── Yönlendirme ──────────────────────────────────────────────────────────
  const response = NextResponse.redirect(finalUrl, 307);

  if (isNewSession) {
    response.cookies.set('piinti_session', sessionId, {
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
  }

  return response;
}
