import type { MetadataRoute } from 'next';

// PWA: telefona "Ana ekrana ekle" ile uygulama gibi kurulur. Play Store (TWA) başvurusu da bu manifesti kullanır.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Piinti: Fiyat Karşılaştırma',
    short_name: 'Piinti',
    description: 'Aynı ürünün mağazalardaki güncel fiyatlarını ve fiyat geçmişini karşılaştırın.',
    lang: 'tr',
    dir: 'ltr',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    categories: ['shopping', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Ürün ara', url: '/urunler?source=pwa', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Fiyat rehberleri', url: '/en-ucuz?source=pwa', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
