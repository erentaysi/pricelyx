import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */

// Güvenlik başlıkları burada (middleware yerine): her istekte fonksiyon çalıştırmadan, CPU harcamadan eklenir.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }, // kamera: barkod okutma (yalnız kendi sitemiz)
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
    : []),
];

const nextConfig = {
  // Kendi sunucumuz (Dockerfile.web): küçük, tek başına çalışan çıktı. Vercel'de kapalı.
  output: process.env.SELF_HOSTED === '1' ? 'standalone' : undefined,
  // Dolan sayfa eski 404 koduyla kalmasın (deploy/cache-handler.cjs). Vercel kendi önbelleğini kullanır.
  cacheHandler: process.env.SELF_HOSTED === '1' ? fileURLToPath(new URL('./deploy/cache-handler.cjs', import.meta.url)) : undefined,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      }
    ],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Servis çalışanı her ziyarette tazelensin (eski sürüm takılı kalmasın)
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
    ];
  },
};

export default nextConfig;
