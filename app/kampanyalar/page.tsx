import { supabase, supabaseAdmin } from '@/lib/supabase';
import type { CardBadge } from '@/app/components/ProductCard';
import { ListingHeader, ProductGrid } from '@/app/components/Listing';
import { ExternalLink, CheckCircle2 } from 'lucide-react';
import CopyButton from './CopyButton';
import { generateSeoMetadata } from '@/lib/seo';

export const metadata = generateSeoMetadata({
  title: 'Fırsatlar ve İndirim Kampanyaları',
  description: 'Fiyatı düşen ürünler, güncel indirim kodları ve mağaza kampanyaları tek sayfada. Trendyol, Hepsiburada, Amazon ve diğer mağazalardaki fırsatları Piinti ile yakalayın.',
  path: '/kampanyalar',
});

export const revalidate = 3600;
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

// Kampanya yalnızca gerçek bir takip/kampanya linkiyle gösterilir. Yalnızca mağaza ana sayfasına giden kayıtlar
// (scripts/seed_campaigns.js'in yazdığı 20 örnek kampanya: PRIME50, FEST25... gibi doğrulanmamış kupon kodları) gösterilmez.
const DEAL_FRESH_DAYS = 7;

function hasRealTrackingLink(link: unknown): boolean {
  try {
    const u = new URL(String(link));
    return (u.protocol === 'https:' || u.protocol === 'http:') && (u.pathname.replace(/\/+$/, '') !== '' || u.search !== '');
  } catch {
    return false;
  }
}

export default async function Kampanyalar() {
  // 1. İndirimli Ürünleri Çek
  const { data: discountedProducts } = await supabase
    .from('products')
    .select(`
      id, title, slug, image_url, store_count,
      brands (name),
      product_prices!inner (price, original_price, vendor_id, last_updated_at, updated_at, vendors(id, name, blocked_since))
    `)
    .is('canonical_id', null) // kopya (birleştirilmiş) ürünler listelenmez
    .neq('product_prices.product_url', '') // Mağaza linki olmayan fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql)
    // İndirim yalnızca son 7 günde güncellenmiş fiyattan hesaplanır: bayat fiyatla "%39 indirim" gösterilmez.
    .gte('product_prices.last_updated_at', new Date(Date.now() - DEAL_FRESH_DAYS * 86400000).toISOString())
    .not('product_prices.original_price', 'is', null)
    // Sırasız 200 ürün her yenilemede başka ürünler getiriyordu; önce çok mağazada satılanlar
    .order('store_count', { ascending: false }).order('id').limit(200);

  let realDeals: any[] = [];
  if (discountedProducts) {
    realDeals = discountedProducts.map((p: any) => {
      const prices = p.product_prices || [];
      const bestPriceObj = prices.reduce((prev: any, curr: any) => (prev.price < curr.price ? prev : curr), prices[0] || { price: 0, original_price: 0 });
      
      let discountPercent = 0;
      if (bestPriceObj.original_price > bestPriceObj.price) {
        discountPercent = Math.round(((bestPriceObj.original_price - bestPriceObj.price) / bestPriceObj.original_price) * 100);
      }
      
      return {
        ...p,
        calculatedDiscount: discountPercent
      };
    }).filter(p => p.calculatedDiscount > 0)
      .sort((a, b) => b.calculatedDiscount - a.calculatedDiscount)
      .slice(0, 10);
  }

  // 2. Affiliate Kampanya ve Kuponları Çek
  const { data: affiliateCampaigns } = await supabase
    .from('affiliate_campaigns')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  const now = new Date();
  const activeCampaigns = (affiliateCampaigns || []).filter((c: any) => {
    if (!hasRealTrackingLink(c.tracking_link)) return false;
    if (!c.date_end) return true;
    return new Date(c.date_end) > now;
  });

  // Fiyatı düşenler: mağazanın kendi fiyat geçmişine göre (pg_cron'un 6 saatte bir doldurduğu önbellek; RLS: sadece sunucu).
  const { data: dropRows } = await supabaseAdmin.from('social_drop_cache').select('slug, drop_pct').order('rn').limit(20);
  const dropBySlug = new Map<string, number>();
  for (const d of dropRows || []) if (!dropBySlug.has(d.slug)) dropBySlug.set(d.slug, Number(d.drop_pct));
  let dropProducts: any[] = [];
  if (dropBySlug.size) {
    const { data } = await supabase.from('products').select(`id, title, slug, image_url, category_id, store_count,
      brands (name), product_prices!inner (price, original_price, vendor_id, last_updated_at, updated_at, vendors(id, name, blocked_since))`)
      .in('slug', Array.from(dropBySlug.keys())).is('canonical_id', null).neq('product_prices.product_url', '');
    const map = new Map((data || []).map((p: any) => [p.slug, p]));
    dropProducts = Array.from(dropBySlug.keys()).map((s) => map.get(s)).filter(Boolean).slice(0, 10);
  }
  const dropBadges: Record<string, CardBadge> = {};
  for (const p of dropProducts) dropBadges[p.id] = { text: `%${dropBySlug.get(p.slug)} düştü`, tone: 'drop' };
  const dealBadges: Record<string, CardBadge> = {};
  for (const p of realDeals) dealBadges[p.id] = { text: `%${p.calculatedDiscount} indirim`, tone: 'gap' };

  const schemaData = activeCampaigns.map((camp: any) => ({
    "@context": "https://schema.org",
    "@type": "Offer",
    "name": camp.title,
    "description": camp.description,
    "url": "https://www.piinti.com/kampanyalar",
    "seller": {
      "@type": "Organization",
      "name": camp.campaign_name
    }
  }));

  const jumpLinks = [
    ...(dropProducts.length ? [{ href: '#fiyati-dusenler', name: 'Fiyatı düşenler' }] : []),
    ...(realDeals.length ? [{ href: '#indirimdekiler', name: 'İndirimdeki ürünler' }] : []),
    ...(activeCampaigns.length ? [{ href: '#kuponlar', name: 'Mağaza kuponları' }] : []),
  ];

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      {schemaData.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData).replace(/</g, '\\u003c') }} />
      )}
      <ListingHeader
        crumbs={[{ name: 'Ana Sayfa', href: '/' }, { name: 'Kampanyalar' }]}
        title="Fırsatlar ve kampanyalar"
        description="Fiyatı gerçekten düşen ürünler, mağazada indirimde görünen ürünler ve mağaza kuponları. Fiyatlar mağazada değişebilir; satın almadan önce kontrol edin."
      />

      <div className="container mx-auto px-4 pt-4 space-y-8">
        {jumpLinks.length > 1 && (
          <nav aria-label="Bölümler" className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
            {jumpLinks.map((l) => (
              <a key={l.href} href={l.href} className="shrink-0 h-9 px-4 inline-flex items-center rounded-full border border-slate-300 bg-white text-sm text-slate-700 hover:border-primary hover:text-primary transition-colors whitespace-nowrap">{l.name}</a>
            ))}
          </nav>
        )}

        {dropProducts.length > 0 && (
          <section id="fiyati-dusenler" className="scroll-mt-28">
            <h2 className="text-lg md:text-xl font-bold text-slate-900">Fiyatı düşenler</h2>
            <p className="text-[13px] text-slate-500 mt-0.5 mb-3">Mağazanın kendi fiyat geçmişine göre son günlerde fiyatı düşen ürünler.</p>
            <ProductGrid products={dropProducts} badges={dropBadges} />
          </section>
        )}

        <section id="indirimdekiler" className="scroll-mt-28">
          <h2 className="text-lg md:text-xl font-bold text-slate-900">İndirimdeki ürünler</h2>
          {/* Eskiden "gece yarısında son bulacak" + geri sayım vardı: fiyatların bittiği bir an yok, sahte aciliyetti. */}
          <p className="text-[13px] text-slate-500 mt-0.5 mb-3">İndirim oranı mağazanın kendi liste fiyatına göredir (son 7 günde güncellenen fiyatlar).</p>
          {realDeals.length === 0 ? (
            <p className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">Son 7 günde güncellenmiş fiyatlar arasında indirimde görünen ürün yok.</p>
          ) : (
            <ProductGrid products={realDeals} badges={dealBadges} />
          )}
        </section>

        {activeCampaigns.length > 0 && (
          <section id="kuponlar" className="scroll-mt-28">
            <h2 className="text-lg md:text-xl font-bold text-slate-900">Mağaza kuponları</h2>
            <p className="text-[13px] text-slate-500 mt-0.5 mb-3">Anlaşmalı mağazaların kampanya ve indirim kodları.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeCampaigns.map((camp: any) => {
                const isDecathlon = camp.campaign_name.toLowerCase().includes('decathlon');
                const hasPromo = camp.promo_code && !isDecathlon;
                return (
                  <article key={camp.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col">
                    <p className="text-xs font-semibold text-primary">{camp.campaign_name}</p>
                    <h3 className="mt-1 text-base font-bold text-slate-900 leading-snug">{camp.title}</h3>
                    {camp.description && <p className="mt-1 text-sm text-slate-600 line-clamp-2">{camp.description}</p>}
                    {camp.discount_info && (
                      <p className="mt-3 inline-flex items-center gap-1.5 self-start bg-emerald-50 text-emerald-700 text-sm font-medium px-2.5 py-1 rounded-md">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> {camp.discount_info} indirim
                      </p>
                    )}
                    <div className="mt-auto pt-4 flex flex-col gap-2">
                      {hasPromo ? (
                        <div className="flex gap-2">
                          <div className="flex-1 bg-slate-50 border border-dashed border-slate-300 rounded-lg px-3 h-11 font-mono font-semibold text-slate-800 flex items-center justify-center tracking-wider uppercase truncate">
                            {camp.promo_code}
                          </div>
                          <CopyButton code={camp.promo_code} tracking_link={camp.tracking_link} />
                        </div>
                      ) : (
                        <p className="text-[13px] text-slate-500">İndirim linke tanımlı, kod gerekmez.</p>
                      )}
                      <a href={camp.tracking_link} target="_blank" rel="noopener noreferrer sponsored" className="h-11 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors">
                        Kampanyaya git <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
        {/* "Günde 1 kez e-postana gönderiyoruz" bülten formu kaldırıldı: form hiçbir yere göndermiyordu ve e-posta
            servisi yok. Fiyat alarmı e-postası açıldığında (NEXT_PUBLIC_ENABLE_PRICE_ALERTS) gerçek bir bülten eklenebilir. */}
      </div>
    </main>
  );
}
