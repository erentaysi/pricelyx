import Link from "next/link";
import { supabase, supabaseAdmin } from "@/lib/supabase";
import FilterSidebar, { MobileFilterButton, SortSelect } from "./FilterSidebar";
import { listingUrl, parsePriceParam } from "@/lib/listing-url";
import { NAV_CATEGORIES } from "@/lib/nav-categories";
import { getListingFilters } from "@/lib/listing-filters";
import { ListingHeader, ProductGrid, Pagination, EmptyState } from "@/app/components/Listing";
import { Metadata } from 'next';
import { analyzePriceTrend } from "@/lib/analytics";
import Image from "next/image";
import { generateProductSlug } from "@/lib/utils";
import { routes, SITE_URL } from "@/lib/routes";
import { brandSlug } from "@/lib/brands";
import { withTimeoutRetry } from "@/lib/db-retry";
import { searchTokens, asBarcode, applySearchTokens, tokenFilters, rankRows, RANK_LIMIT } from "@/lib/search";
import { correctTokens, isCommonWord } from "@/lib/search-correct";
import { redirect } from "next/navigation";

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

export async function generateMetadata({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }): Promise<Metadata> {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = one(searchParams.q);
  const cat = one(searchParams.cat);
  const brand = one(searchParams.brand);
  let title = "Tüm Ürünler";
  let description = "Ürünlerin farklı mağazalardaki fiyatlarını ve fiyat geçmişini Piinti ile karşılaştırın.";

  if (q) {
    title = `"${q}" İçin En Ucuz Fiyatlar ve Modeller`;
    description = `"${q}" aramanız için en uygun fiyatlı seçenekleri, mağaza karşılaştırmalarını ve kullanıcı yorumlarını burada bulun.`;
  } else if (cat) {
    const catName = NAV_CATEGORIES.find((c) => c.slug === cat)?.name || cat;
    title = `${catName} Modelleri ve En Uygun Fiyatlar`;
    description = `En iyi ${catName} ürünlerini, indirimleri ve tüm mağaza fiyatlarını Piinti kalitesiyle karşılaştırın.`;
  } else if (brand) {
    title = `${brand} Ürünleri, Fiyatları ve Kampanyaları`;
    description = `${brand} marka tüm ürünlerin en güncel piyasa fiyatlarını ve indirimlerini keşfedin.`;
  }

  // Filtreli/sayfalı/aramalı /urunler varyasyonları indekslenmez (yinelenen içerik, force-dynamic CPU).
  // İndekslenecek karşılıkları statik (ISR) kategori/marka sayfalarıdır; canonical oraya işaret eder.
  const hasParams = Object.values(searchParams).some((v) => v !== undefined && v !== '');
  const catSlug = cat && /^[a-z0-9-]+$/.test(cat) ? cat : undefined;
  const bSlug = brand ? brandSlug(brand) : undefined;
  const canonical = catSlug && bSlug
    ? routes.categoryBrandCanonical(catSlug, bSlug)
    : catSlug
    ? routes.categoryCanonical(catSlug)
    : bSlug && !q
    ? routes.brandCanonical(bSlug)
    : `${SITE_URL}${routes.listing()}`;

  return {
    title: `${title}`,
    description,
    alternates: { canonical },
    robots: {
      index: !hasParams,
      follow: true,
    }
  };
}

export default async function UrunlerPage({ searchParams }: { searchParams: { _up?: string; exact?: string; q?: string, cat?: string, brand?: string, min_price?: string, max_price?: string, multi?: string, store?: string, sort?: string, page?: string } }) {
  // Sıralama ve fiyat/mağaza filtreleri products.best_price / store_count kolonlarıyla veritabanında yapılır
  // (bkz. supabase/migrations/20261202060000_product_offer_stats.sql). best_price yalnız 30 günden taze fiyatlardır.
  const { q, cat, brand, page } = searchParams;
  const sort = searchParams.sort === 'price_asc' || searchParams.sort === 'price_desc' ? searchParams.sort : 'recommended';
  let minPrice = parsePriceParam(searchParams.min_price);
  let maxPrice = parsePriceParam(searchParams.max_price);
  if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  // multi=1: en az 2 mağaza, multi=3: en az 3 mağaza. store: yalnız bu mağazada (son 30 günde) fiyatı olanlar.
  const multi = searchParams.multi === '3' ? '3' : searchParams.multi === '1' ? '1' : undefined;
  const storeId = /^\d{1,6}$/.test(searchParams.store || '') ? Number(searchParams.store) : undefined;

  const currentPage = Math.max(1, parseInt(page || '1', 10) || 1);
  const pageSize = 24;
  const from = (currentPage - 1) * pageSize;
  const to = from + pageSize - 1;

  // Kategori ve marka önce numarasıyla çözülür: products.category_id / brand_id üzerinden süzmek sıralama
  // dizinlerini (20261209120000_listing_sort_indexes.sql) kullanır. Ad/slug ile birleştirerek süzmek 3 sn
  // zaman aşımına düşüyordu (10 Aralık 2026, /urunler?cat=elektronik).
  const [catRow, brandRows] = await Promise.all([
    cat ? supabase.from('categories').select('id, slug, parent_id').then((r) => {
      const all = r.data || [];
      const me = all.find((c: any) => c.slug === cat);
      if (!me) return null;
      // Ana kategori seçilince alt (ve alt-alt) kategorilerin ürünleri de gelir: "Elektronik" -> telefon, laptop...
      const ids = new Set<number>([me.id]);
      for (let grew = true; grew;) { grew = false; for (const c of all) if (!ids.has(c.id) && c.parent_id != null && ids.has(c.parent_id)) { ids.add(c.id); grew = true; } }
      return { id: me.id as number, ids: Array.from(ids) };
    }) : null,
    brand ? supabase.from('brands').select('id').eq('name', brand).then((r) => r.data || []) : null,
  ]);
  const unknownFilter = (cat && !catRow) || (brand && brandRows && brandRows.length === 0);

  // Barkod: 8-14 haneli sayı aranırsa doğrudan ürün sayfasına gidilir; bizde yoksa açıkça söylenir.
  const barcode = asBarcode(q);
  let barcodeMissing = false;
  if (barcode && !cat && !brand) {
    const { data: hit } = await supabase.rpc('piinti_find_by_barcode', { code: barcode });
    await supabaseAdmin.from('search_log').insert({ q: barcode, results: hit?.length ? 1 : 0, barcode: true }).then(() => {}, () => {});
    if (hit && hit[0]?.slug) redirect(routes.product(hit[0].slug));
    barcodeMissing = true;
  }

  // Arama: her kelime ayrı aranır, Türkçe karakter ve noktalama yok sayılır (products.search_norm, lib/search.ts).
  const tokens = q ? searchTokens(q) : [];

  const buildQuery = (ids?: string[], toks: string[] = tokens, idsOnly = false, byIds = false, unsorted = false, countOnly = false) => {
    let query = supabase.from('products').select(idsOnly ? 'id, store_count, best_price, created_at' : `
    *,
    brands(name),
    categories${cat ? '' : '!inner'}(name, slug),
    product_prices!inner(price, vendor_id, last_updated_at, updated_at, vendors(id, name, blocked_since))${storeId ? ', sv:product_prices!inner(vendor_id)' : ''}
  `, countOnly ? { count: 'exact', head: true } : unsorted || idsOnly ? {} : { count: q ? 'exact' : 'estimated' }).is('canonical_id', null) as any; // kopya ürünler ve linksiz fiyatlar listelenmez
    if (!idsOnly) query = query.neq('product_prices.product_url', '');

    // Önerilen: önce daha çok mağazada güncel fiyatı olanlar, sonra ucuz olan; fiyata göre sıralamada fiyatsızlar dışarıda.
    if (sort === 'price_asc' || sort === 'price_desc') {
      query = query.not('best_price', 'is', null);
      if (!unsorted) query = query.order('best_price', { ascending: sort === 'price_asc' });
    } else if (!unsorted) {
      query = query
        .order('store_count', { ascending: false })
        .order('best_price', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });
    }

    if (ids) query = query.in('id', ids);
    else query = applySearchTokens(query, toks, true);
    if (catRow) query = catRow.ids.length > 1 ? query.in('category_id', catRow.ids) : query.eq('category_id', catRow.id);
    if (brandRows && brandRows.length) query = query.in('brand_id', brandRows.map((b: any) => b.id));
    if (minPrice) query = query.gte('best_price', minPrice);
    if (maxPrice) query = query.lte('best_price', maxPrice);
    if (multi) query = query.gte('store_count', multi === '3' ? 3 : 2);
    if (storeId) query = query.eq('sv.vendor_id', storeId).neq('sv.product_url', '')
      .gte('sv.last_updated_at', new Date(Date.now() - 30 * 864e5).toISOString());
    // Veritabanı yavaşken (kota dolu) 30 sn bekleyip 504 vermek yerine 9 sn'de vazgeçip hata mesajı gösterilir.
    return (byIds || countOnly ? query : unsorted ? query.limit(RANK_LIMIT) : query.range(from, to)).abortSignal(AbortSignal.timeout(9000));
  };

  // Kartlardaki fiyat yorumu için son 30 günün geçmişi. Aramada ürün ayrıntısıyla aynı anda okunur.
  const readHistory = (ids: string[]) => supabase
    .from('price_history')
    .select('product_id, vendor_id, price, recorded_at')
    .in('product_id', ids)
    .gte('recorded_at', new Date(Date.now() - 30 * 864e5).toISOString())
    .order('recorded_at', { ascending: false })
    .abortSignal(AbortSignal.timeout(5000));
  let earlyHistory: { ids: Set<string>; result: any } | null = null;

  // Arama iki adımdır: önce sıradaki kimlikler ve sayı, sonra yalnız onların ayrıntısı. Tek sorguda sıralama, fiyat ve
  // nadir kelime birleşince veritabanı bütün ürünleri tarayıp 3 sn sınırına takılıyordu ("nayk", 22 Aralık 2026).
  // Eşleşmeyi tek geçişte sıralayıp sayan veritabanı fonksiyonu (20261224120000_search_products.sql).
  // Hata verirse ya da sayfa sonuçların dışındaysa null: aşağıdaki sorgularla aranır.
  const searchOnce = async (toks: string[]): Promise<any> => {
    const f = tokenFilters(toks, true);
    const { data, error }: any = await withTimeoutRetry(() => supabase.rpc('search_products', {
      p_regex: f.flatMap((x) => x.regex ?? []), p_like: f.flatMap((x) => x.like ?? []),
      p_cats: catRow ? catRow.ids : null, p_brands: brandRows?.length ? brandRows.map((b: any) => b.id) : null,
      p_min: minPrice || null, p_max: maxPrice || null, p_min_stores: multi === '3' ? 3 : multi ? 2 : null,
      p_sort: sort, p_limit: pageSize, p_offset: from,
    }).abortSignal(AbortSignal.timeout(9000)));
    if (error) { console.error('[UrunlerPage] search_products:', error.message); return null; }
    if (!data.length && from > 0) return null;
    return { data, error: null, count: data.length ? Number(data[0].total) : 0 };
  };
  const search = async (toks: string[]): Promise<any> => {
    if (!toks.length || storeId) return withTimeoutRetry(() => buildQuery(undefined, toks));
    const found = (await searchOnce(toks)) ?? (await searchSteps(toks));
    if (found.error || !found.data?.length) return found;
    const ids = found.data.map((r: any) => r.id);
    const [res, history]: any[] = await Promise.all([withTimeoutRetry(() => buildQuery(ids, toks, false, true)), readHistory(ids)]);
    earlyHistory = { ids: new Set(ids), result: history };
    // Sıra arama adımından gelir (eşit ürünlerde ayrıntı sorgusu başka sıralayabilir)
    const at = new Map<string, number>(ids.map((id: string, i: number) => [id, i] as [string, number]));
    return { ...res, data: res.data?.sort((a: any, b: any) => at.get(a.id)! - at.get(b.id)!), count: found.count };
  };
  // Fonksiyonsuz yedek yol
  const searchSteps = async (toks: string[]): Promise<any> => {
    // Tek ve yaygın kelime ("puma"): eşleşme RANK_LIMIT'i kesin aşar, az eşleşme denemesi boşa bekletir, atlanır.
    const wide = toks.length === 1 && !cat && !brand && !minPrice && !maxPrice && !multi && isCommonWord(toks[0], RANK_LIMIT * 1.5);
    const few: any = wide ? null : await withTimeoutRetry(() => buildQuery(undefined, toks, true, false, true));
    // Az eşleşme: hepsi geldi, sıralama ve sayfa burada. Çok eşleşme: veritabanı sıralama dizininden hızlıca verir.
    let found: any;
    if (few && !few.error && few.data.length < RANK_LIMIT) {
      found = { data: rankRows(few.data as any[], sort).slice(from, to + 1), error: null, count: few.data.length };
    } else {
      // Sıralı sayfa ile toplam sayı ayrı sorgularda, aynı anda: tek sorguda art arda çalışıp süreleri toplanıyordu (24 Aralık 2026).
      const [rows, total]: any[] = await Promise.all([
        withTimeoutRetry(() => buildQuery(undefined, toks, true)),
        withTimeoutRetry(() => buildQuery(undefined, toks, true, false, true, true)),
      ]);
      // Sayım alınamazsa sonuçlar yine gösterilir; bilinen en az eşleşme sayısı yazılır.
      found = { ...rows, count: total.count ?? few?.data?.length ?? rows.data?.length ?? null };
    }
    return found;
  };

  // Bilinmeyen kategori/marka ya da bulunamayan barkod: sorgu atılmaz, boş liste gösterilir
  // Az sonuç: yazım hatası olabilir ("filips" -> philips, "kahve makinasi" -> makinesi). Kelimeler ürün adlarındaki
  // daha yaygın yazılışa çevrilip bir daha aranır; daha çok sonuç verirse o gösterilir (lib/search-correct.js).
  // exact=1: kullanıcı "yine de ... ara" dedi, düzeltme yapılmaz.
  const canFix = !barcode && !unknownFilter && !barcodeMissing && tokens.length > 0 && searchParams.exact !== '1';
  const fix = canFix ? correctTokens(tokens) : null;
  let corrected: string | null = null;
  // Filtre listesi ürünleri beklemez, aynı anda okunur. Aramada yalnız sonuçlardaki marka ve mağazalar listelenir.
  const filtersPromise = getListingFilters(cat, fix?.sure ? fix.tokens : tokens);
  let products: any[] | null = null;
  let productsError: any = null;
  let totalCount: number | null = null;

  // Ürün adlarında hiç geçmeyen kelime ("bosh"): asıl arama boşuna yapılmaz (eşleşmesiz arama 3 sn zaman
  // aşımını bekletiyordu), doğrudan düzeltilmiş hâliyle aranır; o da boşsa asıl aramaya dönülür.
  if (fix?.sure) {
    const res = await search(fix.tokens);
    if (!res.error && (res.count ?? 0) > 0) {
      ({ data: products, count: totalCount } = res);
      corrected = fix.tokens.join(' ');
    }
  }
  if (!corrected) {
    ({ data: products, error: productsError, count: totalCount } = unknownFilter || barcodeMissing
      ? { data: [] as any[], error: null, count: 0 }
      : await search(tokens));

    // Hiç bulunmayan kelime aramayı zaman aşımına da düşürebiliyor: o durumda da düzeltilmiş hâli denenir.
    if (fix?.changed && !fix.sure && (productsError || (totalCount ?? 0) < 10)) {
      const res = await search(fix.tokens);
      if (!res.error && (productsError || (res.count ?? 0) > (totalCount ?? 0))) {
        ({ data: products, count: totalCount } = res);
        productsError = null;
        corrected = fix.tokens.join(' ');
      }
    }
  }

  // Hiç sonuç yoksa yazım hatası olabilir ("filips" -> Philips): benzer yazılışlarla bir daha dene.
  let fuzzy = false;
  if (!productsError && !barcodeMissing && !unknownFilter && tokens.length && (totalCount ?? 0) === 0 && currentPage === 1) {
    const { data: near } = await supabase.rpc('piinti_search_fuzzy', { q, lim: pageSize }).abortSignal(AbortSignal.timeout(5000));
    const ids = (near || []).map((r: any) => r.id);
    if (ids.length) {
      const res: any = await withTimeoutRetry(() => buildQuery(ids));
      if (!res.error && res.data?.length) {
        ({ data: products, count: totalCount } = res);
        fuzzy = true;
        // Önerilen sıralamada en benzer yazılış önce gelsin (yoksa çok mağazalı ama az benzer ürün öne çıkıyor).
        if (sort === 'recommended' && products) {
          const rank = new Map<string, number>(ids.map((id: string, i: number) => [id, i] as [string, number]));
          products = [...products].sort((a: any, b: any) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
        }
      }
    }
  }

  // Aranan kelime kaydı (yalnız normalize metin + sonuç sayısı; IP, kullanıcı vb. yok). İlk sayfada, filtresiz aramada.
  // _up: site alarmının yoklaması (lib/monitoring/uptime.ts), gerçek arama değil.
  // Yazma sayfayı bekletmez; sayfa bitmeden (aşağıda) tamamlanması beklenir.
  let searchLogged: PromiseLike<void> | undefined;
  if (tokens.length && !searchParams._up && currentPage === 1 && !cat && !brand && !productsError) {
    searchLogged = supabaseAdmin.from('search_log').insert({ q: tokens.join(' ').slice(0, 120), results: totalCount ?? 0, fuzzy: fuzzy || !!corrected }).abortSignal(AbortSignal.timeout(3000))
      .then(() => {}, () => {});
  }

  let hasError = false;
  if (productsError) {
    console.error('[UrunlerPage] Ürünler yüklenirken Supabase hatası:', productsError);
    hasError = true;
  }

  let filteredProducts = products || [];

  // Sadece en az 1 fiyatı olan (fiyatı toplanmış) ürünleri listele
  filteredProducts = filteredProducts.filter((p: any) => p.product_prices && p.product_prices.length > 0);

  // Sayfadaki ürünler için son 30 günlük fiyat geçmişini ayrı hafif sorguyla çek
  if (filteredProducts.length > 0) {
    const productIds = filteredProducts.map((p: any) => p.id);
    const early = earlyHistory as { ids: Set<string>; result: any } | null;
    const { data: historyData, error: historyErr } = early && productIds.every((id: string) => early.ids.has(id))
      ? early.result
      : await readHistory(productIds);

    if (historyErr) {
      console.error('[UrunlerPage] Fiyat geçmişi yüklenirken hata:', historyErr);
    }

    const historyByProduct: Record<string, any[]> = {};
    (historyData || []).forEach((h: any) => {
      if (!historyByProduct[h.product_id]) historyByProduct[h.product_id] = [];
      historyByProduct[h.product_id].push(h);
    });

    filteredProducts.forEach((p: any) => {
      p.price_history = historyByProduct[p.id] || [];
    });
  }

  const currentSort = sort;

  /* Şimdilik devre dışı: Fiyata göre sıralama DB seviyesine taşınana kadar gizlendi
  const getPrice = (p: any) => {
    const priceStr = p.product_prices?.[0]?.price || p.price_history?.[0]?.price;
    return priceStr ? parseFloat(priceStr.toString().replace(/[^0-9.]/g, '')) : 0;
  };

  if (sort === 'price_asc') {
    filteredProducts.sort((a: any, b: any) => getPrice(a) - getPrice(b));
  } else if (sort === 'price_desc') {
    filteredProducts.sort((a: any, b: any) => getPrice(b) - getPrice(a));
  }
  */

  const totalItems = totalCount ?? filteredProducts.length;
  const totalPages = Math.ceil(totalItems / pageSize);
  const current = { q, cat, brand, sort, min: minPrice ? String(minPrice) : undefined, max: maxPrice ? String(maxPrice) : undefined, multi, store: storeId ? String(storeId) : undefined };
  const buildPageUrl = (targetPage: number) => {
    const base = listingUrl(current);
    const exact = searchParams.exact === '1' ? `${base.includes('?') ? '&' : '?'}exact=1` : '';
    if (targetPage <= 1) return base + exact;
    return `${base}${exact}${base.includes('?') || exact ? '&' : '?'}page=${targetPage}`;
  };

  const [filters] = await Promise.all([filtersPromise, searchLogged]);
  const activeFilterCount = [cat, brand, minPrice || maxPrice, multi, storeId].filter(Boolean).length;

  // Schema.org: CollectionPage & ItemList & BreadcrumbList
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      { '@type': 'ListItem', position: 2, name: 'Tüm Ürünler', item: routes.listingCanonical() },
      ...(cat ? [{ '@type': 'ListItem', position: 3, name: cat, item: routes.categoryCanonical(cat) }] : [])
    ]
  };

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: q ? `"${q}" Arama Sonuçları` : cat ? `${cat} Modelleri` : 'Tüm Ürünler',
    url: `${SITE_URL}${routes.listing()}`,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: filteredProducts.slice(0, 20).map((p: any, i: number) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: routes.productCanonical(p.slug || generateProductSlug(p.title, p.id))
      }))
    }
  };

  const heading = q ? `"${q}" için sonuçlar` : filters.categoryName ? `${filters.categoryName}${brand ? ` · ${brand}` : ''}` : brand ? `${brand} ürünleri` : 'Tüm ürünler';

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, '\\u003c') }} />

      <div className="bg-slate-50 min-h-screen">
        <ListingHeader
          crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Tüm ürünler', href: q || cat || brand ? '/urunler' : undefined }, ...(q || cat || brand ? [{ name: heading }] : [])]}
          title={heading}
          count={hasError ? undefined : `${new Intl.NumberFormat('tr-TR').format(totalItems)} ürün`}
        />
        <div className="container mx-auto px-4 py-5 flex gap-5 items-start">
          <FilterSidebar categories={filters.categories} brands={filters.brands} stores={filters.stores} current={current} />

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-3">
              <MobileFilterButton active={activeFilterCount} />
              <p className="hidden md:block text-sm text-slate-600">
                {totalPages > 1 ? `Sayfa ${currentPage} / ${totalPages}` : null}
              </p>
              <SortSelect current={current} />
            </div>

            {corrected && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <strong>&quot;{corrected}&quot;</strong> için sonuçları gösteriyoruz.{' '}
                <a href={`${listingUrl(current)}&exact=1`} className="underline">Yine de &quot;{q}&quot; ara</a>
              </p>
            )}
            {fuzzy && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                &quot;{q}&quot; için birebir sonuç bulamadık, benzer yazılışa sahip ürünleri gösteriyoruz.
              </p>
            )}
            {hasError ? (
              <EmptyState title="Ürünler yüklenemedi" text="Sunucudan ürün listesi alınırken bir sorun oluştu. Sayfayı yenilemeyi dene." href={buildPageUrl(currentPage)} cta="Tekrar dene" />
            ) : barcodeMissing ? (
              <EmptyState title="Bu barkodu henüz takip etmiyoruz" text={`${barcode} barkodlu bir ürün listemizde yok. Ürün adını ya da model kodunu yazarak aramayı deneyebilirsin.`} href="/urunler" cta="Tüm ürünler" />
            ) : filteredProducts.length === 0 ? (
              <EmptyState title="Aradığın ürünü bulamadık" text="Bu filtrelere uyan ürün yok. Filtreleri temizleyip farklı bir arama deneyebilirsin." href="/urunler" cta="Filtreleri temizle" />
            ) : (
              <ProductGrid products={filteredProducts} wide={false} />
            )}

            {!hasError && <Pagination page={currentPage} totalPages={totalPages} href={buildPageUrl} />}
          </div>
        </div>
      </div>
    </>
  );
}
