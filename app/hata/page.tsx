'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Home } from 'lucide-react';
import { Suspense } from 'react';

const ERROR_MESSAGES: Record<string, { title: string; desc: string }> = {
  'eksik-parametre': {
    title: 'Geçersiz Bağlantı',
    desc: 'Bu mağaza bağlantısı eksik parametreler içeriyor. Lütfen ürün sayfasına dönüp tekrar deneyin.',
  },
  'gecersiz-vendor': {
    title: 'Mağaza Tanımlanamadı',
    desc: 'Mağaza bilgisi doğrulanamadı. Ürün sayfasına dönerek farklı bir mağazayı deneyebilirsiniz.',
  },
  'magaza-bulunamadi': {
    title: 'Mağaza Fiyatı Bulunamadı',
    desc: 'Bu mağaza için kayıtlı fiyat bilgisi şu an veritabanımızda bulunmuyor. Fiyat listesi güncelleniyor olabilir.',
  },
  'gecersiz-url': {
    title: 'Geçersiz Mağaza Bağlantısı',
    desc: 'Bu ürün için kayıtlı mağaza bağlantısı geçerli bir URL değil. Lütfen başka bir mağazayı deneyin.',
  },
};

function HataIcerik() {
  const searchParams = useSearchParams();
  const kod = searchParams.get('kod') || 'genel';
  const urunId = searchParams.get('urun');

  const hata = ERROR_MESSAGES[kod] || {
    title: 'Mağazaya Yönlendirme Başarısız',
    desc: 'Mağazaya yönlendirilirken bir sorun oluştu. Lütfen ürün sayfasına dönüp tekrar deneyin.',
  };

  return (
    <main className="min-h-[70vh] bg-slate-50 py-10 flex items-center justify-center px-4">
      <div className="max-w-lg w-full">
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 text-center">
          {/* İkon */}
          <div className="w-12 h-12 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-6 h-6 text-amber-600" />
          </div>

          {/* Başlık */}
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            {hata.title}
          </h1>

          {/* Açıklama */}
          <p className="text-sm text-slate-600 leading-relaxed mb-5">
            {hata.desc}
          </p>

          {/* Hata kodu (geliştirici/destek için) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 mb-8 inline-block">
            <span className="text-xs text-slate-500">
              Hata Kodu: {kod}
            </span>
          </div>

          {/* CTA Butonları */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {urunId ? (
              <Link
                prefetch={false} href={`/urun/${urunId}`}
                className="flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white font-semibold px-5 h-11 rounded-lg text-sm transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Ürün Sayfasına Dön
              </Link>
            ) : null}
            <Link
              href="/"
              className="flex items-center justify-center gap-2 bg-white border border-slate-200 text-slate-700 font-semibold px-5 h-11 rounded-lg text-sm hover:border-primary hover:text-primary transition-colors"
            >
              <Home className="w-4 h-4" />
              Ana Sayfaya Git
            </Link>
          </div>
        </div>

        <p className="text-center text-sm text-slate-500 mt-4">
          Sorun devam ederse{' '}
          <Link href="/iletisim" className="text-primary hover:underline">
            bize ulaşın
          </Link>
          .
        </p>
      </div>
    </main>
  );
}

export default function HataSayfasi() {
  return (
    <Suspense fallback={
      <main className="min-h-[70vh] bg-slate-50 py-10 flex items-center justify-center">
        <div className="text-slate-400 font-bold text-sm">Yükleniyor...</div>
      </main>
    }>
      <HataIcerik />
    </Suspense>
  );
}
