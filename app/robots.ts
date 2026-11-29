import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/routes';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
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
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
