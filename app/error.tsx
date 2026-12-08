'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/monitoring/logger';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Hatayı merkezi logger'a gönder
    logger.error('Global Application Error', error);
  }, [error]);

  return (
    <main className="min-h-[70vh] bg-slate-50 px-4 py-10">
      <div className="max-w-md mx-auto bg-white rounded-xl border border-slate-200 p-6 md:p-8 text-center">
        <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Sayfa şu an yüklenemedi</h1>
        <p className="mt-2 text-sm text-slate-600">Geçici bir sorun oluştu. Birkaç saniye sonra tekrar deneyin.</p>
        <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
          <button
            onClick={() => reset()}
            className="h-11 px-5 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Tekrar dene
          </button>
          <Link
            href="/"
            className="h-11 px-5 inline-flex items-center justify-center border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg hover:border-primary hover:text-primary transition-colors"
          >
            Ana sayfaya dön
          </Link>
        </div>
      </div>
    </main>
  );
}
