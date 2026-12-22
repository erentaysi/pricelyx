import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/routes';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      // Bize ziyaretçi getirmeyen, binlerce sayfayı ürettirip Vercel ücreti yazdıran tarayıcılar.
      // Google, Bing, Yandex ve ChatGPT gibi ziyaretçi getirenler açık kalır.
      userAgent: ['SemrushBot', 'MJ12bot', 'DotBot', 'Bytespider', 'PetalBot', 'BLEXBot', 'DataForSeoBot'],
      disallow: '/',
    }, {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/', 
        '/satici/panel/', 
        '/hesabim/',
        '/api/',
        '/git/', // Affiliate out-link yönlendirmeleri
        // Parametreli liste/arama varyasyonları (force-dynamic, noindex): tarama bütçesi ve CPU.
        // Sade /urunler ile /kategori, /marka sayfaları taranmaya açık.
        '/urunler?',
        '/magaza/*/liste',
      ],
    }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
