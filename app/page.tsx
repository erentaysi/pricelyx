import Link from 'next/link';
import { BadgeCheck, RefreshCw, Store } from 'lucide-react';
import { supabase, supabaseAdmin } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { NAV_CATEGORIES } from '@/lib/nav-categories';
import ProductRow from '@/app/components/ProductRow';
import type { CardBadge } from '@/app/components/ProductCard';

export const revalidate = 3600; // 1 saatlik ISR caching
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

// Ana sayfanın tek adresi (?source=pwa, utm vb. parametreli sürümler buna toplanır)
export const metadata = { alternates: { canonical: routes.homeCanonical(), languages: { 'tr-TR': '/' } } };

// Kart için gereken alanlar. Linksiz fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql).
const CARD_FIELDS = `id, title, slug, image_url, category_id, store_count,
  brands (name),
  product_prices!inner (price, original_price, vendor_id, last_updated_at, updated_at, vendors(id, name, blocked_since))`;

// Anasayfadaki kategori sıraları: birden çok mağazada fiyatı en çok olan kategoriler (9 Aralık 2026 sayımı).
const HOME_ROWS = [
  { id: 27, slug: 'mutfak-gerecleri-zuccaciye', title: 'Mutfak Gereçleri & Züccaciye' },
  { id: 5, slug: 'ev-yasam', title: 'Ev & Yaşam' },
  { id: 48, slug: 'spor-giyim-ekipman', title: 'Spor Giyim & Ekipman' },
  { id: 41, slug: 'ayakkabi-canta', title: 'Ayakkabı & Çanta' },
  { id: 51, slug: 'saglik-bakim-kozmetik', title: 'Sağlık, Bakım & Kozmetik' },
  { id: 3, slug: 'bilgisayar-laptop', title: 'Bilgisayar & Laptop' },
];

// Veritabanı kotası dolup yavaşladığında (11 Aralık) sorgular 30 sn bekleyip sayfayı 504'e düşürüyordu.
// Her sorgu en çok 8 sn bekler; yetişmeyen bölüm boş geçilir, sayfa yine açılır.
const DB_WAIT_MS = 8000;
const wait = () => AbortSignal.timeout(DB_WAIT_MS);

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n));

/** Birden çok mağazada fiyatı olan ürünler (karşılaştırma sitesinin vitrini). */
function multiStore() {
  return supabase.from('products').select(CARD_FIELDS)
    .is('canonical_id', null).gte('store_count', 2).not('image_url', 'is', null)
    .neq('product_prices.product_url', '');
}

/** Slug listesindeki ürünleri listedeki sırayla döndürür. */
async function bySlugs(slugs: string[]) {
  if (!slugs.length) return [];
  const { data } = await supabase.from('products').select(CARD_FIELDS)
    .in('slug', slugs).is('canonical_id', null).neq('product_prices.product_url', '').abortSignal(wait());
  const map = new Map((data || []).map((p: any) => [p.slug, p]));
  return slugs.map((s) => map.get(s)).filter(Boolean) as any[];
}

export default async function Home() {
  const [
    { count: productCount },
    { data: vendorsWithPrices },
    { data: gapRows },
    { data: dropRows },
    mostCompared,
    ...categoryRows
  ] = await Promise.all([
    // Sayaçlar "+" ile gösterilir: tam sayım (yoğun saatte 5 sn) yerine planlayıcı tahmini yeterli.
    supabase.from('products').select('*', { count: 'estimated', head: true }).is('canonical_id', null).abortSignal(wait()),
    // Mağaza sayısı: sitede en az bir (linkli) fiyatı gösterilen mağazalar.
    supabase.from('vendors').select('id, product_prices!inner(id)').neq('product_prices.product_url', '').limit(1, { referencedTable: 'product_prices' }).abortSignal(wait()),
    // Mağazalar arası fark ve fiyat düşüşü: pg_cron'un 6 saatte bir hazırladığı önbellek tabloları (RLS: sadece sunucu).
    supabaseAdmin.from('social_gap_cache').select('slug, gap').order('rn').limit(30).abortSignal(wait()),
    supabaseAdmin.from('social_drop_cache').select('slug, drop_pct').order('rn').limit(15).abortSignal(wait()),
    multiStore().order('store_count', { ascending: false }).order('best_price', { ascending: true }).limit(10).abortSignal(wait()),
    ...HOME_ROWS.map((r) => multiStore().eq('category_id', r.id).order('store_count', { ascending: false }).limit(10).abortSignal(wait())),
  ]);

  // Eskiden bir ürün sorgusu düşünce hata fırlatılıyordu (ISR eski dolu sayfayı sunsun diye). Ama önbellekte sayfa
  // yoksa (deploy sonrası) bu, ziyaretçiye 504 demekti (11 Aralık). Artık hiç fırlatılmaz: gelmeyen bölüm gizlenir,
  // kategoriler ve arama her durumda çalışır; sayfa en geç 1 saatte (revalidate) dolu haline döner.
  const productResults = [mostCompared, ...categoryRows];
  const failedCount = productResults.filter((r) => r.error).length;
  if (failedCount) console.error(`[ana sayfa] ${failedCount}/${productResults.length} ürün bölümü alınamadı: ${productResults.find((r) => r.error)?.error?.message}`);

  // Aynı ürün önbellekte iki kez olabiliyor (birleştirilmemiş kopyalar): slug'a göre tekilleştir.
  const gapBySlug = new Map<string, number>();
  for (const g of gapRows || []) if (!gapBySlug.has(g.slug)) gapBySlug.set(g.slug, Number(g.gap));
  const dropBySlug = new Map<string, number>();
  for (const d of dropRows || []) if (!dropBySlug.has(d.slug)) dropBySlug.set(d.slug, Number(d.drop_pct));

  const [gapProducts, dropProducts] = await Promise.all([
    bySlugs(Array.from(gapBySlug.keys()).slice(0, 10)),
    bySlugs(Array.from(dropBySlug.keys()).slice(0, 10)),
  ]);
  const gapBadges: Record<string, CardBadge> = {};
  for (const p of gapProducts) gapBadges[p.id] = { text: `${tl(gapBySlug.get(p.slug)!)} ₺ fark`, tone: 'gap' };
  const dropBadges: Record<string, CardBadge> = {};
  for (const p of dropProducts) dropBadges[p.id] = { text: `%${dropBySlug.get(p.slug)} düştü`, tone: 'drop' };

  const vendorCount = (vendorsWithPrices || []).length;
  const productLabel = productCount ? `${tl(Math.floor(productCount / 1000) * 1000)}+` : 'Binlerce';

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://www.piinti.com/#website",
        "url": "https://www.piinti.com/",
        "name": "Piinti",
        "description": "Mağaza fiyatlarını ve fiyat geçmişini karşılaştıran fiyat karşılaştırma sitesi",
        "potentialAction": {
          "@type": "SearchAction",
          "target": { "@type": "EntryPoint", "urlTemplate": "https://www.piinti.com/urunler?q={search_term_string}" },
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "Organization",
        "@id": "https://www.piinti.com/#organization",
        "name": "Piinti",
        "url": "https://www.piinti.com",
        "logo": { "@type": "ImageObject", "url": "https://www.piinti.com/logo.jpg" },
        "sameAs": ["https://www.instagram.com/piinti.tr"]
      }
    ]
  };

  return (
    <div className="bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Giriş: kısa başlık, gerçek sayılar ve kategoriler. Arama üst menüde. */}
      <section className="bg-white border-b border-slate-200">
        <div className="container mx-auto px-4 py-6 md:py-8">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">Mağaza fiyatlarını karşılaştır, en ucuzunu bul</h1>
          <p className="text-sm text-slate-600 mt-1">
            {productLabel} ürün{vendorCount > 0 ? `, ${vendorCount} mağaza` : ''}. Her fiyatın yanında ne zaman güncellendiğini görürsün.
          </p>
          <nav aria-label="Kategoriler" className="mt-5 grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
            {NAV_CATEGORIES.slice(0, 16).map((c, i) => (
              <Link
                key={c.slug}
                prefetch={false} href={routes.category(c.slug)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 px-1 py-3 text-center hover:border-primary/40 hover:bg-primary/5 transition-colors ${i >= 8 ? 'hidden lg:flex' : ''}`}
              >
                <c.icon className="w-6 h-6 text-primary" aria-hidden="true" />
                <span className="text-[11px] sm:text-xs font-medium text-slate-700 leading-tight line-clamp-2">{c.short}</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <ProductRow
        title="Mağazalar arası fiyat farkı en büyük olanlar"
        subtitle="Aynı ürün, farklı mağazada bu kadar pahalı. Etiket en ucuz ile en pahalı mağaza arasındaki farkı gösterir."
        products={gapProducts}
        badges={gapBadges}
      />
      <ProductRow
        title="Fiyatı düşenler"
        subtitle="Son günlerde fiyatı gerçekten düşen ürünler (mağazanın kendi fiyat geçmişine göre)."
        products={dropProducts}
        badges={dropBadges}
      />
      <ProductRow
        title="En çok mağazada karşılaştırılanlar"
        subtitle="En fazla mağazada satılan ürünler ve en ucuz fiyatları."
        href="/urunler"
        products={mostCompared.data || []}
      />
      {HOME_ROWS.map((r, i) => (
        <ProductRow key={r.id} title={r.title} href={routes.category(r.slug)} products={categoryRows[i].data || []} />
      ))}

      {/* Neden Piinti: sadece doğrulanabilir iddialar */}
      <section className="bg-white border-t border-slate-200 mt-6">
        <div className="container mx-auto px-4 py-10 grid gap-6 md:grid-cols-3">
          {[
            { icon: Store, title: 'Gerçek mağaza fiyatları', text: 'Her fiyatın yanında mağazasının linki var. Linki olmayan fiyatı göstermiyoruz.' },
            { icon: RefreshCw, title: 'Güncelleme zamanı açık', text: 'Ürün sayfasında her fiyatın ne zaman güncellendiği yazar. 30 günden eski fiyat "güncel değil" diye işaretlenir.' },
            { icon: BadgeCheck, title: 'Ücretsiz, üyeliksiz', text: 'Karşılaştırma için üye olman gerekmez. Mağazadan alışverişte ek ücret ödemezsin.' },
          ].map((f) => (
            <div key={f.title} className="flex gap-3">
              <div className="w-10 h-10 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <f.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">{f.title}</h2>
                <p className="text-[13px] text-slate-600 mt-1 leading-relaxed">{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
