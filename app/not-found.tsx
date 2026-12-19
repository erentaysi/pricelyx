import Link from 'next/link';
import { Search } from 'lucide-react';
import type { Metadata } from 'next';
import { NAV_CATEGORIES } from '@/lib/nav-categories';

export const metadata: Metadata = {
  title: 'Sayfa Bulunamadı',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="min-h-[70vh] bg-slate-50 px-4 py-10">
      <div className="max-w-xl mx-auto bg-white rounded-xl border border-slate-200 p-6 md:p-8 text-center">
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Bu sayfayı bulamadık</h1>
        <p className="mt-2 text-sm text-slate-600">
          Ürün yayından kalkmış ya da adres değişmiş olabilir. Aradığınız ürünü arama kutusundan bulabilirsiniz.
        </p>
        <form action="/urunler" role="search" className="mt-5 flex">
          <label htmlFor="nf-q" className="sr-only">Ürün ara</label>
          <input id="nf-q" name="q" type="search" placeholder="Ürün, marka, model kodu veya barkod ara"
            className="flex-1 min-w-0 h-12 px-3 rounded-l-lg border-2 border-r-0 border-primary text-[15px] focus:outline-none" />
          <button type="submit" aria-label="Ara" className="h-12 px-4 rounded-r-lg bg-primary hover:bg-primary-dark text-white">
            <Search className="w-5 h-5" aria-hidden="true" />
          </button>
        </form>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {NAV_CATEGORIES.slice(0, 6).map((c) => (
            <Link key={c.slug} prefetch={false} href={`/kategori/${c.slug}`} className="h-9 px-3 inline-flex items-center rounded-full border border-slate-300 text-sm text-slate-700 hover:border-primary hover:text-primary transition-colors">
              {c.short}
            </Link>
          ))}
        </div>
        <Link href="/" className="mt-6 inline-flex items-center text-sm font-semibold text-primary hover:underline">Ana sayfaya dön</Link>
      </div>
    </main>
  );
}
