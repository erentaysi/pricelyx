import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import ProductCard, { type CardBadge } from './ProductCard';
import { jumpPages } from '@/lib/pagination';

/** Liste sayfalarının ortak parçaları: üst başlık, bağlantı çipleri, ürün ızgarası, sayfalama. */

export function ListingHeader({ crumbs, title, description, count }: {
  crumbs: { name: string; href?: string }[];
  title: string;
  description?: string;
  count?: string;
}) {
  return (
    <div className="bg-white border-b border-slate-200">
      <div className="container mx-auto px-4 py-5">
        <nav aria-label="Sayfa yolu" className="flex items-center flex-wrap gap-x-1 text-[13px] text-slate-500 -my-2">
          {crumbs.map((c, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />}
              {c.href ? <Link prefetch={false} href={c.href} className="inline-flex items-center hover:text-primary hover:underline">{c.name}</Link> : <span className="text-slate-700">{c.name}</span>}
            </span>
          ))}
        </nav>
        <h1 className="mt-2 text-xl md:text-2xl font-bold text-slate-900">
          {title}
          {count && <span className="ml-2 text-sm font-normal text-slate-500 align-middle">{count}</span>}
        </h1>
        {description && <p className="text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">{description}</p>}
      </div>
    </div>
  );
}

export function ChipLinks({ label, links }: { label: string; links: { name: string; href: string }[] }) {
  if (!links.length) return null;
  return (
    <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
      <span className="shrink-0 text-[13px] font-semibold text-slate-500">{label}</span>
      {links.map((l) => (
        <Link key={l.href} prefetch={false} href={l.href} className="shrink-0 h-8 px-3 inline-flex items-center rounded-full border border-slate-300 bg-white text-[13px] text-slate-700 hover:border-primary hover:text-primary transition-colors whitespace-nowrap">
          {l.name}
        </Link>
      ))}
    </div>
  );
}

export function ProductGrid({ products, wide = true, badges }: { products: any[]; wide?: boolean; badges?: Record<string, CardBadge> }) {
  return (
    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 md:gap-3 ${wide ? 'lg:grid-cols-4 xl:grid-cols-5' : 'lg:grid-cols-3 xl:grid-cols-4'}`}>
      {products.map((p) => <ProductCard key={p.id} product={p} badge={badges?.[p.id]} />)}
    </div>
  );
}

// prefetch kapalı: görünen her sayfa linki için arka planda yeni sayfa üretilmesin (veritabanı yükü).
// jump: altta "Sayfaya git" satırı (Google'ın derindeki sayfalara az tıkla ulaşması için).
export function Pagination({ page, totalPages, href, jump = false }: { page: number; totalPages: number; href: (p: number) => string; jump?: boolean }) {
  if (totalPages <= 1) return null;
  const btn = 'h-10 min-w-10 px-3 inline-flex items-center justify-center rounded-lg border text-sm font-semibold transition-colors';
  const pages = Array.from(new Set([1, page - 1, page, page + 1, totalPages])).filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  return (
    <nav aria-label="Sayfalar" className="mt-8">
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
      {page > 1 && <Link href={href(page - 1)} className={`${btn} border-slate-300 bg-white text-slate-700 hover:border-primary`} rel="prev" prefetch={false}>Önceki</Link>}
      {pages.map((p, i) => (
        <span key={p} className="inline-flex items-center gap-1.5">
          {i > 0 && p - pages[i - 1] > 1 && <span className="text-slate-400">…</span>}
          {p === page
            ? <span aria-current="page" className={`${btn} border-primary bg-primary text-white`}>{p}</span>
            : <Link href={href(p)} className={`${btn} border-slate-300 bg-white text-slate-700 hover:border-primary`} prefetch={false}>{p}</Link>}
        </span>
      ))}
      {page < totalPages && <Link href={href(page + 1)} className={`${btn} border-slate-300 bg-white text-slate-700 hover:border-primary`} rel="next" prefetch={false}>Sonraki</Link>}
      </div>
      {jump && totalPages > 4 && (
        <div className="mt-4 flex items-center justify-center flex-wrap gap-x-1 text-[13px] text-slate-500">
          <span className="mr-1">Sayfaya git:</span>
          {jumpPages(page, totalPages).filter((p) => p !== page).map((p) => (
            <Link key={p} href={href(p)} prefetch={false} aria-label={`Sayfa ${p}`} className="min-w-8 h-8 px-1.5 inline-flex items-center justify-center hover:text-primary hover:underline">{p}</Link>
          ))}
        </div>
      )}
    </nav>
  );
}

export function EmptyState({ title, text, href, cta }: { title: string; text: string; href: string; cta: string }) {
  return (
    <div className="py-16 px-6 text-center bg-white rounded-xl border border-slate-200">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">{text}</p>
      <Link prefetch={false} href={href} className="mt-5 inline-flex h-10 px-5 items-center rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors">{cta}</Link>
    </div>
  );
}
