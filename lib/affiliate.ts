// Kullanıcıyı mağazaya gönderen linki üretir. Her zaman ÜRÜNE ÖZEL sayfaya gider, mağaza ana sayfasına değil.
// Öncelik: ürüne özel affiliate linki → mağaza deep-link şablonu → bilinen ağlar (Amazon, LG/Admitad) → ham ürün linki.

export const AMAZON_TAG = 'piinti21-21';
const LG_ADMITAD_BASE = 'https://kjuzv.com/g/kzqyy0q257e3ccfa16cbef2202fc4d/';

export interface OutboundLink {
  url: string;
  isAffiliate: boolean;
}

function isAmazonHost(host: string): boolean {
  return /(^|\.)amazon\.(com\.tr|com|de|co\.uk|fr|it|es|nl)$/i.test(host);
}

/** Amazon ürün linkine Piinti ortaklık etiketini ekler (varsa eskisinin yerine). */
export function withAmazonTag(productUrl: string): string | null {
  try {
    const u = new URL(productUrl);
    if (!isAmazonHost(u.hostname)) return null;
    // Reklam linki (/sspa/click?url=/.../dp/KOD/...): düz ürün linkine çevir; etiketin reklam yönlendirmesinden geçtiği belli değil.
    if (u.pathname.startsWith('/sspa/')) {
      const asin = u.searchParams.get('url')?.match(/\/dp\/([A-Z0-9]{10})(?=[/?]|$)/i)?.[1];
      if (asin) return `${u.origin}/dp/${asin}?tag=${AMAZON_TAG}`;
    }
    u.searchParams.set('tag', AMAZON_TAG);
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Mağaza düzeyindeki şablonu ürüne özel derin linke çevirir.
 * Şablon `{url}` içermeli (ör. https://ag.example/r?u={url}); içermiyorsa tüm ürünleri tek sayfaya göndereceği için kullanılmaz.
 */
export function applyDeepLinkTemplate(template: string | null | undefined, productUrl: string): string | null {
  if (!template || !template.includes('{url}')) return null;
  return template.split('{url}').join(encodeURIComponent(productUrl));
}

export function buildOutboundLink(
  vendorName: string,
  productUrl: string,
  opts: { productAffiliateUrl?: string | null; vendorDeepLinkTemplate?: string | null } = {}
): OutboundLink {
  if (opts.productAffiliateUrl && /^https?:\/\//i.test(opts.productAffiliateUrl)) {
    return { url: opts.productAffiliateUrl, isAffiliate: true };
  }

  const templated = applyDeepLinkTemplate(opts.vendorDeepLinkTemplate, productUrl);
  if (templated) return { url: templated, isAffiliate: true };

  const amazon = withAmazonTag(productUrl);
  if (amazon) return { url: amazon, isAffiliate: true };

  if (vendorName === 'LG Türkiye') {
    return { url: `${LG_ADMITAD_BASE}?ulp=${encodeURIComponent(productUrl)}`, isAffiliate: true };
  }

  // Civil, e-bebek, Toyzz Shop vb. için henüz affiliate yok: ham ürün linki
  return { url: productUrl, isAffiliate: false };
}
