import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Search } from 'lucide-react';
import { buildOutboundLink } from '@/lib/affiliate';
import { routes } from '@/lib/routes';
import { storeListUrl, STORE_PAGE_SIZE, type StoreInfo, type StoreOffer, type StoreQuery } from '@/lib/stores';
import { ListingHeader, Pagination, EmptyState } from './Listing';
import OutboundLink from './OutboundLink';

const num = (v: number) => new Intl.NumberFormat('tr-TR').format(v);
const trPrice = (v: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2, minimumFractionDigits: v % 1 ? 2 : 0 }).format(v) + ' ₺';

/** Mağazanın kendi ilanı: yalnız o mağazanın fiyatı ve linki. Resim ve ad bizim ürün sayfamıza, düğme mağazaya gider. */
function OfferCard({ store, o }: { store: StoreInfo; o: StoreOffer }) {
  const hasImage = !!o.image_url?.startsWith('http');
  const seller = o.seller_name && o.seller_name !== store.name ? ` / ${o.seller_name}` : '';
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-[box-shadow,border-color] hover:border-slate-300 hover:shadow-md">
      <Link prefetch={false} href={routes.product(o.slug)} className="group block flex-1">
        <div className="relative m-4 aspect-square">
          <Image src={hasImage ? o.image_url!.replace('http://', 'https://') : '/brand/piinti-logo.png'} alt={o.title} fill loading="lazy"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw" className={`object-contain ${hasImage ? '' : 'p-6 opacity-30'}`} />
        </div>
        <h2 className="mx-3 line-clamp-3 min-h-[36px] text-[13px] leading-[18px] text-slate-800 group-hover:text-primary md:line-clamp-2">{o.title}</h2>
      </Link>
      <div className="px-3 pb-3 pt-2">
        <div className="truncate text-[11px] text-slate-500">{store.name}{seller}</div>
        <div className="text-lg font-bold tracking-tight text-slate-900">{trPrice(Number(o.price))}</div>
        <div className="min-h-[16px] truncate text-[11px] font-medium text-emerald-700">{o.shipping_info}</div>
        <OutboundLink href={buildOutboundLink(store.name, o.product_url, { productAffiliateUrl: o.affiliate_url }).url} productId={o.offer_product_id} vendorId={store.id}
          className="mt-2 flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary/5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white">
          Mağazaya git <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </OutboundLink>
      </div>
    </article>
  );
}

const SORTS = [['recommended', 'Önerilen'], ['price_asc', 'En düşük fiyat'], ['price_desc', 'En yüksek fiyat']] as const;

export default function StoreListing({ store, offers, total, query }: { store: StoreInfo; offers: StoreOffer[]; total: number; query: StoreQuery }) {
  const cat = store.categories.find((c) => c.slug === query.cat);
  const link = (q: Partial<StoreQuery>) => storeListUrl(store.slug, { ...query, page: 1, ...q });
  const cats = [{ name: 'Tümü', slug: undefined as string | undefined, n: store.n }, ...store.categories];
  return (
    <div className="min-h-screen bg-slate-50">
      <ListingHeader
        crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Mağazalar', href: '/magaza' }, { name: store.name, href: cat || query.q ? `/magaza/${store.slug}` : undefined }, ...(cat ? [{ name: cat.name }] : [])]}
        title={cat ? `${store.name} ${cat.name} ürünleri` : `${store.name} ürünleri`}
        count={`${num(total)} ürün`}
      />
      <div className="container mx-auto items-start gap-5 px-4 py-5 lg:flex">
        <nav aria-label={`${store.name} kategorileri`} className="lg:w-56 lg:shrink-0 lg:rounded-xl lg:border lg:border-slate-200 lg:bg-white lg:p-4">
          <h2 className="mb-2 hidden text-sm font-bold text-slate-900 lg:block">Kategoriler</h2>
          <ul className="hide-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:m-0 lg:block lg:p-0">
            {cats.map((c) => (
              <li key={c.name} className="shrink-0">
                <Link prefetch={false} href={link({ cat: c.slug })} aria-current={query.cat === c.slug ? 'page' : undefined}
                  className={`inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3 text-[13px] hover:text-primary lg:h-auto lg:whitespace-normal lg:border-0 lg:px-0 lg:py-1.5 ${query.cat === c.slug ? 'border-primary font-semibold text-primary' : 'border-slate-300 bg-white text-slate-700'}`}>
                  <span>{c.name} <span className="text-slate-500">({num(c.n)})</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <form action={`/magaza/${store.slug}/liste`} role="search" className="flex h-10 w-full overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-primary sm:w-72">
              <input name="q" type="search" defaultValue={query.q} maxLength={80} placeholder={`${store.name} içinde ara`} aria-label={`${store.name} içinde ara`} className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
              {query.cat && <input type="hidden" name="cat" value={query.cat} />}
              {query.sort !== 'recommended' && <input type="hidden" name="sort" value={query.sort} />}
              <button type="submit" aria-label="Ara" className="px-3 text-slate-500 hover:text-primary"><Search className="h-4 w-4" aria-hidden="true" /></button>
            </form>
            <div className="flex items-center gap-1 text-[13px]" role="group" aria-label="Sıralama">
              {SORTS.map(([key, label]) => (
                <Link key={key} prefetch={false} href={link({ sort: key })} aria-current={query.sort === key ? 'true' : undefined}
                  className={`rounded-lg px-2.5 py-2 ${query.sort === key ? 'bg-primary/10 font-semibold text-primary' : 'text-slate-600 hover:text-primary'}`}>{label}</Link>
              ))}
            </div>
          </div>
          {offers.length ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-3 xl:grid-cols-4">
              {offers.map((o) => <OfferCard key={o.id} store={store} o={o} />)}
            </div>
          ) : (
            <EmptyState title="Ürün bulunamadı" text={`${store.name} mağazasında bu aramaya uyan ürün yok.`} href={`/magaza/${store.slug}`} cta={`Tüm ${store.name} ürünleri`} />
          )}
          <Pagination page={query.page} totalPages={Math.ceil(total / STORE_PAGE_SIZE)} href={(p) => link({ page: p })} />
          <p className="mt-6 text-xs text-slate-500">Fiyatlar {store.name} mağazasından alınır ve değişebilir; son fiyatı mağazanın sitesinde kontrol et.</p>
        </div>
      </div>
    </div>
  );
}
