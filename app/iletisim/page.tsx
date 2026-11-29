import type { Metadata } from 'next';

// İçerik henüz yok ("çok yakında"): ince sayfa indekslenmesin.
export const metadata: Metadata = {
  title: 'İletişim',
  robots: { index: false, follow: true },
};

export default function Iletisim() {
  return (
    <div className="container mx-auto px-4 py-20 min-h-[50vh] text-center">
      <h1 className="text-4xl font-bold mb-4">İletişim</h1>
      <p className="text-gray-600">Bu sayfa çok yakında aktif edilecektir.</p>
    </div>
  );
}
