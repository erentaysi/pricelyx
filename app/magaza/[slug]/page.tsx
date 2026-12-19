import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Metadata } from "next";
import { ListingHeader, ProductGrid, EmptyState } from "@/app/components/Listing";
import { generateSeoSlug } from "@/lib/utils";

export const revalidate = 21600; // 6 saat: fiyatlar günde iki kez gelir; saatlik yenileme Vercel önbellek yazma ücretini şişiriyordu
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

// Boş liste şart: Next 14 onsuz bu sayfayı önbelleğe almaz, her ziyarette yeniden üretir.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { data: allVendors } = await supabase.from("vendors").select("name");
  const vendor = (allVendors || []).find(v => generateSeoSlug(v.name) === params.slug);

  if (!vendor) {
    return { title: "Mağaza Bulunamadı" };
  }

  const title = `${vendor.name} Mağazası Ürünleri ve İndirimleri`;
  const description = `${vendor.name} mağazasında satılan tüm ürünleri inceleyin. En uygun ${vendor.name} fiyatlarını ve kampanyalarını Piinti'de keşfedin.`;

  return {
    title,
    description,
    alternates: { canonical: `https://www.piinti.com/magaza/${generateSeoSlug(vendor.name)}` }
  };
}

export default async function MagazaPage({ params }: { params: { slug: string } }) {
  const { data: allVendors } = await supabase.from("vendors").select("id, name");
  const vendor = (allVendors || []).find(v => generateSeoSlug(v.name) === params.slug);

  if (!vendor) {
    notFound();
  }

  // Bu mağazada linkli fiyatı olan ürünler; kartta diğer mağazaların fiyatları da görünsün diye fiyatlar ayrıca (filtresiz) çekilir.
  const { data: products } = await supabase.from("products").select(`
    id, title, slug, image_url, category_id, store_count,
    brands (name),
    here:product_prices!inner (vendor_id),
    product_prices (price, vendor_id, product_url, last_updated_at, updated_at, vendors(id, name, blocked_since))
  `)
    .eq("here.vendor_id", vendor.id)
    .neq("here.product_url", "")
    .is("canonical_id", null)
    .order("store_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(60);

  const list = (products || []).map((p: any) => ({
    ...p,
    product_prices: (p.product_prices || []).filter((x: any) => x.product_url),
  }));
  // Hiç ürünü olmayan mağaza kaydı (deneme kayıtları, henüz bağlanmamış mağazalar) boş sayfa olarak yayınlanmaz.
  if (list.length === 0) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: vendor.name,
    description: `${vendor.name} mağazasında satılan ürünler`,
    url: `https://www.piinti.com/magaza/${generateSeoSlug(vendor.name)}`
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ListingHeader
        crumbs={[{ name: "Ana sayfa", href: "/" }, { name: "Tüm ürünler", href: "/urunler" }, { name: vendor.name }]}
        title={`${vendor.name} ürünleri ve fiyatları`}
        description={`${vendor.name} mağazasındaki ürünler ve aynı ürünlerin diğer mağazalardaki fiyatları. Birden çok mağazada satılanlar önce gösterilir.`}
      />
      <div className="container mx-auto px-4 py-5">
        {list.length > 0
          ? <ProductGrid products={list} />
          : <EmptyState title="Bu mağazanın ürünü bulunamadı" text="Mağazanın fiyatları şu an güncellenmiyor olabilir." href="/urunler" cta="Tüm ürünlere bak" />}
      </div>
    </div>
  );
}
