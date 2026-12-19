import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import ProductCard, { type CardBadge } from './ProductCard';

/**
 * Anasayfa ürün sırası: başlık + "Tümünü gör" + kartlar. Telefonda yana kayar (2'şer kart), geniş ekranda ızgara.
 */
export default function ProductRow({ title, subtitle, href, products, badges }: {
  title: string;
  subtitle?: string;
  href?: string;
  products: any[];
  badges?: Record<string, CardBadge>;
}) {
  if (products.length < 4) return null;
  // Geniş ekranda sıralar 5'li: yarım kalan son sırayı gösterme (ör. 8 ürün → 5).
  if (products.length > 5 && products.length < 10) products = products.slice(0, 5);
  return (
    <section className="py-6 md:py-8">
      <div className="container mx-auto px-4">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-[13px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {href && (
            <Link prefetch={false} href={href} className="shrink-0 inline-flex items-center gap-0.5 text-sm font-semibold text-primary hover:underline underline-offset-4">
              Tümünü gör <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="-mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-1 md:mx-0 md:px-0 md:grid md:grid-cols-4 lg:grid-cols-5 md:overflow-visible">
          {products.map((p) => (
            <div key={p.id} className="snap-start shrink-0 w-[46%] sm:w-[31%] md:w-auto">
              <ProductCard product={p} badge={badges?.[p.id]} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
