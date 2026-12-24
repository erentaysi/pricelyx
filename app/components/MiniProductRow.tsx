import Link from 'next/link';
import Image from 'next/image';
import { ChevronRight } from 'lucide-react';
import { routes } from '@/lib/routes';
import { buyableOffers, countStores, isPriceStale } from '@/lib/price-utils';

/**
 * Ürün sayfasının altındaki hafif ürün sırası: ProductCard'lı 10 kart tek başına ürün sayfasının önemli bir
 * bölümüydü ve Vercel yazılan boyuta göre ücret alıyor.
 */
export default function MiniProductRow({ title, href, products }: { title: string; href?: string; products: any[] }) {
  const cards = products.map((p) => {
    const fresh = (p.product_prices || []).filter((o: any) => !isPriceStale(o) && Number(o.price) > 0);
    const price = fresh.length ? Math.min(...buyableOffers(fresh).map((o: any) => Number(o.price))) : null;
    return { p, price, stores: countStores(fresh) };
  }).filter((c) => c.price !== null && c.p.slug);
  if (cards.length < 3) return null;
  return (
    <section className="container mx-auto px-4 py-6 md:py-8">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 className="text-lg md:text-xl font-bold text-slate-900">{title}</h2>
        {href && (
          <Link prefetch={false} href={href} className="shrink-0 inline-flex items-center gap-0.5 text-sm font-semibold text-primary hover:underline underline-offset-4">
            Tümünü gör <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map(({ p, price, stores }) => (
          <Link key={p.id} prefetch={false} href={routes.product(p.slug)} className="flex flex-col rounded-xl border border-slate-200 bg-white p-3 hover:border-primary transition-colors">
            <span className="relative block aspect-square">
              <Image src={p.image_url.replace('http://', 'https://')} alt="" fill sizes="20vw" className="object-contain p-2" loading="lazy" />
            </span>
            <span className="mt-2 text-[13px] leading-[18px] text-slate-800 line-clamp-2">{p.title}</span>
            <span className="mt-auto pt-2 text-lg font-bold text-slate-900">{new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(price as number)} ₺</span>
            <span className="text-[11px] text-slate-500">{stores > 1 ? `${stores} mağazada` : 'Tek mağazada'}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
