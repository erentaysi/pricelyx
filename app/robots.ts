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
        '/git/' // Affiliate out-link yönlendirmeleri
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
