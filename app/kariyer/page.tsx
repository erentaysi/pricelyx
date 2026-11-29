import type { Metadata } from 'next';

// İçerik henüz yok ("çok yakında"): ince sayfa indekslenmesin.
export const metadata: Metadata = {
  title: 'Kariyer',
  robots: { index: false, follow: true },
};

export default function Kariyer() {
  return (
    <div className="container mx-auto px-4 py-20 min-h-[50vh] text-center">
      <h1 className="text-4xl font-bold mb-4">Kariyer</h1>
      <p className="text-gray-600">Ekibimize katılın! Açık pozisyonlar çok yakında burada yayınlanacak.</p>
    </div>
  );
}
