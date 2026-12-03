import Link from 'next/link';
import type { Metadata } from 'next';
import { ChevronRight, ArrowRight } from 'lucide-react';
import { SITE_URL } from '@/lib/routes';
import { GUIDE_TOPICS } from '@/lib/guides/topics';

export const metadata: Metadata = {
  title: 'Fiyat Rehberleri: En Ucuz Ürünler ve Mağaza Karşılaştırmaları',
  description: 'Kulaklık, süpürge, takviye, kozmetik ve ayakkabıda en ucuz ürünler. Aynı ürünün mağazalardaki güncel fiyatları yan yana.',
  alternates: { canonical: `${SITE_URL}/en-ucuz` },
};

export default function GuidesIndex() {
  return (
    <main className="min-h-screen bg-slate-50 pt-24 pb-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 mb-8">
          <Link href="/" className="hover:text-slate-700">Ana Sayfa</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-slate-600" aria-current="page">Fiyat Rehberleri</span>
        </nav>
        <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight mb-4">Fiyat Rehberleri</h1>
        <p className="text-lg text-slate-600 mb-10 max-w-3xl">
          Her rehber, o üründe güncel fiyatı olan ürünleri mağazalar arasında karşılaştırır. Rakamlar mağaza sitelerinden gelir ve gün içinde güncellenir.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {GUIDE_TOPICS.map((t) => (
            <Link key={t.slug} href={`/en-ucuz/${t.slug}`} className="group bg-white rounded-2xl p-6 border border-slate-100 hover:border-primary hover:shadow-md transition-all">
              <h2 className="text-xl font-black text-slate-900 group-hover:text-primary">En Ucuz {t.name}</h2>
              <p className="text-sm text-slate-500 mt-2 line-clamp-2">{t.intro}</p>
              <span className="inline-flex items-center gap-1 text-sm font-bold text-primary mt-4">Fiyatları gör <ArrowRight className="w-4 h-4" /></span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
