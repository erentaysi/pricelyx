import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { GitCompareArrows } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { specsFromTitle, mergeSpecs } from '@/lib/specs';
import { isAccessoryTitle } from '@/lib/matching/product-matching';
import { ListingHeader } from '@/app/components/Listing';
import CompareClear from './CompareClear';

// Karşılaştırma (yol haritası 2.5): 2-4 ürün yan yana. Seçim tarayıcıda tutulur (lib/compare-store.ts),
// sayfa adresinde ?u=id1,id2 olarak gelir; bağlantı paylaşılabilir. Arama motoruna kapalı (her kombinasyon ayrı sayfa olurdu).
export const metadata: Metadata = {
  title: 'Ürün karşılaştırma',
  description: 'Seçtiğin ürünleri fiyat, mağaza sayısı ve teknik özelliklere göre yan yana karşılaştır.',
  robots: { index: false, follow: true },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tl = (n: number) => `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(n)} TL`;

type Row = { label: string; values: (string | null)[]; best?: number };

export default async function ComparePage({ searchParams }: { searchParams: { u?: string } }) {
  const ids = Array.from(new Set((searchParams.u || '').split(',').map((s) => s.trim()).filter((s) => UUID.test(s)))).slice(0, 4);

  let products: any[] = [];
  if (ids.length) {
    const { data } = await supabase.from('products')
      .select('id, title, slug, image_url, best_price, store_count, best_vendor_id, specs, canonical_id, brands(name), categories(name)')
      .in('id', ids);
    // Seçim sırası korunur; birleştirilmiş (kopya) kayıt seçilmişse yine de gösterilir.
    products = ids.map((id) => (data || []).find((p: any) => p.id === id)).filter(Boolean);
  }

  const vendorIds = Array.from(new Set(products.map((p) => p.best_vendor_id).filter((v) => v != null)));
  const vendorName = new Map<number, string>();
  if (vendorIds.length) {
    const { data } = await supabase.from('vendors').select('id, name').in('id', vendorIds);
    for (const v of data || []) vendorName.set(v.id, v.name);
  }

  if (products.length < 2) {
    return (
      <div className="bg-slate-50 min-h-screen">
        <ListingHeader crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Karşılaştır' }]} title="Ürün karşılaştırma" />
        <div className="container mx-auto px-4 py-8">
          <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-center">
            <GitCompareArrows className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Karşılaştırmak için en az 2 ürün seç</h2>
            <p className="mt-2 text-sm text-slate-600">
              Ürün kartlarının köşesindeki karşılaştır düğmesine bas (en çok 4 ürün). Seçtiklerin ekranın altında görünür,
              oradan &quot;Karşılaştır&quot;a basarak buraya gelirsin.
            </p>
            <Link href="/urunler" className="mt-4 inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">Ürünlere göz at</Link>
          </div>
        </div>
      </div>
    );
  }

  const one = (x: any) => (Array.isArray(x) ? x[0] : x);
  const prices = products.map((p) => (p.best_price != null && Number(p.best_price) > 0 ? Number(p.best_price) : null));
  const minPrice = Math.min(...prices.filter((x): x is number => x != null));
  const specs = products.map((p) => mergeSpecs(p.specs, specsFromTitle(p.title, { accessory: isAccessoryTitle(p.title) })));

  // Özellik satırları: en çok üründe olan özellik önce; yalnız bir üründe olan da gösterilir (boş hücre "—").
  const keyCount = new Map<string, number>();
  for (const s of specs) for (const k of Object.keys(s)) keyCount.set(k, (keyCount.get(k) || 0) + 1);
  const specKeys = Array.from(keyCount.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).map(([k]) => k);

  const rows: Row[] = [
    { label: 'En ucuz fiyat', values: prices.map((x) => (x != null ? tl(x) : null)), best: prices.findIndex((x) => x === minPrice) },
    { label: 'En ucuz mağaza', values: products.map((p) => (p.best_vendor_id != null ? vendorName.get(p.best_vendor_id) || null : null)) },
    { label: 'Fiyatı olan mağaza', values: products.map((p) => (p.store_count ? `${p.store_count} mağaza` : null)) },
    { label: 'Marka', values: products.map((p) => one(p.brands)?.name || null) },
    { label: 'Kategori', values: products.map((p) => one(p.categories)?.name || null) },
    ...specKeys.map((k) => ({ label: k, values: specs.map((s) => (s as Record<string, string>)[k] || null) })),
  ];
  const differs = (r: Row) => new Set(r.values.map((v) => (v || '').toLocaleLowerCase('tr'))).size > 1;
  const categoryNames = new Set(products.map((p) => one(p.categories)?.name).filter(Boolean));

  return (
    <div className="bg-slate-50 min-h-screen pb-24">
      <ListingHeader
        crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Karşılaştır' }]}
        title={`${products.length} ürünü karşılaştır`}
        description="Fiyatlar ve mağaza sayıları güncel en ucuz tekliften. Teknik özellikler mağaza bilgilerinden ve ürün adından; kaynağı olmayan özellik boş kalır, satın almadan önce mağaza sayfasından kontrol et."
      />
      <div className="container mx-auto px-4 py-5 space-y-3">
        {categoryNames.size > 1 && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Seçtiğin ürünler farklı kategorilerde; özellikler birbirini tutmayabilir.
          </p>
        )}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-[13px] md:text-sm">
            <caption className="sr-only">Seçilen ürünlerin karşılaştırması. Farklı olan değerler vurgulu.</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-20 md:w-36 bg-white p-2 md:p-3 text-left text-xs font-semibold text-slate-500">Ürün</th>
                {products.map((p) => (
                  <th key={p.id} scope="col" className="min-w-[140px] md:min-w-[180px] border-l border-slate-100 p-2 md:p-3 text-left align-top font-normal">
                    <Link prefetch={false} href={p.slug ? routes.product(p.slug) : '#'} className="group block">
                      <div className="relative mx-auto mb-2 h-20 w-20 md:h-28 md:w-28">
                        <Image src={p.image_url?.startsWith('http') ? p.image_url.replace('http://', 'https://') : '/brand/piinti-logo.png'} alt="" fill sizes="112px" className="object-contain" />
                      </div>
                      <span className="line-clamp-3 text-[13px] font-semibold leading-snug text-slate-800 group-hover:text-primary">{p.title}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const diff = differs(r);
                return (
                  <tr key={r.label} className="border-t border-slate-100">
                    <th scope="row" className="sticky left-0 z-10 w-20 md:w-36 bg-white p-2 md:p-3 text-left text-[11px] md:text-xs font-semibold text-slate-600 break-words">
                      {r.label}
                    </th>
                    {r.values.map((v, i) => (
                      <td key={i} className={`border-l border-slate-100 p-2 md:p-3 align-top ${r.best === i ? 'font-bold text-emerald-700' : diff ? 'font-medium text-slate-900' : 'text-slate-600'} ${diff && v ? 'bg-amber-50/60' : ''}`}>
                        {v || <span className="text-slate-300" aria-label="bilgi yok">—</span>}
                        {r.best === i && <span className="ml-1 text-xs font-semibold">· en ucuz</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t border-slate-200">
                <th scope="row" className="sticky left-0 z-10 bg-white p-3" />
                {products.map((p) => (
                  <td key={p.id} className="border-l border-slate-100 p-3">
                    {p.slug && (
                      <Link prefetch={false} href={routes.product(p.slug)} className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">
                        Fiyatları gör
                      </Link>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">Vurgulu satırlarda ürünler birbirinden farklı. Özellik bilgisi olmayan hücrede &quot;—&quot; yazar.</p>
        <CompareClear />
      </div>
    </div>
  );
}
