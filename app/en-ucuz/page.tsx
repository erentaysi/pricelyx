import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { ListingHeader } from '@/app/components/Listing';
import { SITE_URL } from '@/lib/routes';
import { GUIDE_TOPICS } from '@/lib/guides/topics';

export const metadata: Metadata = {
  title: 'Fiyat Rehberleri: En Ucuz Ürünler ve Mağaza Karşılaştırmaları',
  description: 'Kulaklık, süpürge, takviye, kozmetik ve ayakkabıda en ucuz ürünler. Aynı ürünün mağazalardaki güncel fiyatları yan yana.',
  alternates: { canonical: `${SITE_URL}/en-ucuz` },
};

export default function GuidesIndex() {
  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <ListingHeader
        crumbs={[{ name: 'Ana Sayfa', href: '/' }, { name: 'Fiyat Rehberleri' }]}
        title="Fiyat rehberleri"
        description="Her rehber, o üründe güncel fiyatı olan ürünleri mağazalar arasında karşılaştırır. Rakamlar mağaza sitelerinden gelir ve gün içinde güncellenir."
      />
      <div className="container mx-auto px-4 pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {GUIDE_TOPICS.map((t) => (
            <Link key={t.slug} prefetch={false} href={`/en-ucuz/${t.slug}`} className="group bg-white rounded-xl p-4 border border-slate-200 hover:border-primary transition-colors">
              <h2 className="text-base font-bold text-slate-900 group-hover:text-primary">En ucuz {t.name.toLocaleLowerCase('tr-TR')}</h2>
              <p className="text-sm text-slate-600 mt-1 line-clamp-2">{t.intro}</p>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary mt-3">Fiyatları gör <ArrowRight className="w-4 h-4" aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
