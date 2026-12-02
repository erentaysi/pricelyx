import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { buildOutboundLink } from '@/lib/affiliate';
import { v4 as uuidv4 } from 'uuid';
import { isRateLimited, isBotUserAgent } from '@/lib/rate-limit';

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
      new URL(`/hata?kod=eksik-parametre`, request.nextUrl.origin),
      307
    );
  }

  const vendorIdInt = parseInt(vendorIdParam, 10);
  if (isNaN(vendorIdInt)) {
    console.error('[git/redirect] Geçersiz vendor_id:', vendorIdParam);
    return NextResponse.redirect(
      new URL(`/hata?kod=gecersiz-vendor`, request.nextUrl.origin),
      307
    );
  }

  // ── Fiyat + Satıcı Kaydını Çek ───────────────────────────────────────────
  // product_prices.affiliate_url: ürüne özel ortaklık linki (varsa öncelikli).
  const { data: priceData, error: priceError } = await supabase
    .from('product_prices')
    .select('vendor_id, product_url, affiliate_url')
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
      new URL(`/hata?kod=magaza-bulunamadi&urun=${productId}`, request.nextUrl.origin),
      307
    );
  }

  const productUrl = priceData.product_url;

  if (!productUrl || !productUrl.startsWith('http')) {
    console.error('[git/redirect] Geçersiz product_url:', productUrl);
    return NextResponse.redirect(
      new URL(`/hata?kod=gecersiz-url&urun=${productId}`, request.nextUrl.origin),
      307
    );
  }

  // ── Satıcı Bilgisi ───────────────────────────────────────────────────────
  // vendors tablosunda affiliate_url kolonu yok: eskiden onu da seçtiği için sorgu hata veriyor,
  // mağaza adı "Bilinmiyor" kalıyor ve LG affiliate linki hiç uygulanmıyordu.
  const { data: vendorData } = await supabase
    .from('vendors')
    .select('name')
    .eq('id', vendorIdInt)
    .maybeSingle();

  const vendorName = vendorData?.name || 'Bilinmiyor';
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

  // Botlar ve aynı IP'den dakikada 30'u aşan tıklamalar istatistiğe yazılmaz; kullanıcı yine mağazaya gider.
  const countClick = !isBotUserAgent(userAgent) && !(await isRateLimited('git', request, 30, 60));

  // Tıklama kaydı (await: Vercel context kapanmasın diye zorunlu)
  if (countClick) await supabase.from('clicks').insert({
    product_id: productId,
    vendor_id: priceData.vendor_id,
    user_agent: userAgent,
    referrer: referrer,
    session_id: sessionId,
    is_affiliate: isAff,
  }).then(({ error: clickErr }) => {
    if (clickErr) console.error('[git/redirect] Click kaydı hatası:', clickErr.message);
  });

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
