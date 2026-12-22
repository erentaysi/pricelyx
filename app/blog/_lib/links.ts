/**
 * Blog yazısından ilgili kategori, marka ve ürün sayfalarına otomatik iç link üretir.
 * Sayfa ISR ile saatte en fazla bir kez render edildiği için sorgu maliyeti düşüktür.
 */
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { brandSlug } from '@/lib/brands';
import { isPriceStale } from '@/lib/price-utils';

type Topic = { keywords: string[]; categorySlug: string; productTerm: string; label: string };

// Anahtar kelime → (ürünü olan) kategori. Sıra önemli: özel olan genel olandan önce.
export const TOPICS: Topic[] = [
  { keywords: ['robot süpürge'], categorySlug: 'supurge-temizlik', productTerm: 'robot süpürge', label: 'Robot Süpürge' },
  { keywords: ['dikey süpürge', 'şarjlı süpürge', 'kablosuz süpürge'], categorySlug: 'supurge-temizlik', productTerm: 'dikey süpürge', label: 'Dikey Süpürge' },
  { keywords: ['buharlı temizlik', 'buharlı mop'], categorySlug: 'supurge-temizlik', productTerm: 'buharlı', label: 'Buharlı Temizlik Makinesi' },
  { keywords: ['ıslak kuru', 'ıslak ve kuru', 'süpürme makinesi', 'süpürge'], categorySlug: 'supurge-temizlik', productTerm: 'süpürge', label: 'Süpürge' },
  { keywords: ['akıllı saat', 'akıllı bileklik'], categorySlug: 'elektronik', productTerm: 'akıllı saat', label: 'Akıllı Saat' },
  { keywords: ['kulaklık', 'kulakiçi', 'kulak içi'], categorySlug: 'elektronik', productTerm: 'kulaklık', label: 'Kulaklık' },
  { keywords: ['laptop', 'dizüstü', 'notebook'], categorySlug: 'bilgisayar-laptop', productTerm: 'laptop', label: 'Laptop' },
  { keywords: ['monitör'], categorySlug: 'bilgisayar-laptop', productTerm: 'monitör', label: 'Monitör' },
  { keywords: ['telefon', 'iphone', 'şarj aleti', 'powerbank'], categorySlug: 'cep-telefonu-aksesuar', productTerm: 'telefon', label: 'Telefon' },
  { keywords: ['playstation', 'konsol', 'xbox', 'nintendo'], categorySlug: 'oyun-konsollari', productTerm: 'konsol', label: 'Oyun Konsolu' },
  { keywords: ['ütü'], categorySlug: 'utu-giysi-bakimi', productTerm: 'ütü', label: 'Ütü' },
  { keywords: ['airfryer', 'fritöz', 'kahve makinesi', 'blender'], categorySlug: 'mutfak-aletleri', productTerm: 'airfryer', label: 'Airfryer' },
  { keywords: ['saç kurutma', 'tıraş', 'epilatör', 'düzleştirici'], categorySlug: 'kisisel-bakim', productTerm: 'tıraş', label: 'Kişisel Bakım' },
  { keywords: ['bebek', 'oyuncak'], categorySlug: 'anne-bebek-oyuncak', productTerm: 'bebek', label: 'Bebek' },
  { keywords: ['servis masası', 'sehpa', 'laptop masası'], categorySlug: 'ev-yasam', productTerm: 'masa', label: 'Masa' },
];

// Mağaza/genel adlar: marka olarak link verilmez.
const MIN_BRAND_PRODUCTS = 5;
// Ana ürün değil aksesuar/yedek parça olan başlıklar (küçük harfe çevrilmiş başlıkta aranır)
const ACCESSORY_RE = /temizle|kılıf|kordon|koruyucu|ekran koruma|yedek|aparat|şarj kablosu|şarj aleti|askı|stand\b|tutucu/;
const BRAND_DENYLIST =new Set(['genel markalar', 'nothing', 'e-bebek', 'robotyedek', 'toyzz shop', 'game garaj']);

export type LinkedCategory = { name: string; href: string };
export type LinkedBrand = { name: string; href: string };
export type LinkedProduct = { title: string; href: string; imageUrl: string | null; brand: string | null; minPrice: number | null };
export type BlogLinks = { categories: LinkedCategory[]; brands: LinkedBrand[]; products: LinkedProduct[]; topics: string[] };

const lower = (s: string) => s.toLocaleLowerCase('tr-TR');
// Metin önce tr-TR ile küçültülür; harf/rakam dışı her karakter kelime sınırıdır.
const NON_WORD = '[^a-z0-9çğıöşüâîû]';
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsWord = (haystack: string, needle: string) =>
  new RegExp(`(^|${NON_WORD})${escapeRe(needle)}`).test(haystack);

const containsWholeWord = (haystack: string, needle: string) =>
  new RegExp(`(^|${NON_WORD})${escapeRe(needle)}($|${NON_WORD})`).test(haystack);

export function detectTopics(text: string): Topic[] {
  const t = lower(text);
  const found: Topic[] = [];
  for (const topic of TOPICS) {
    if (topic.keywords.some((k) => containsWord(t, k)) && !found.some((f) => f.categorySlug === topic.categorySlug && f.productTerm === topic.productTerm)) {
      found.push(topic);
    }
  }
  return found;
}

function tokens(s: string): Set<string> {
  return new Set(lower(s).split(new RegExp(`${NON_WORD}+`)).filter((w) => w.length > 2));
}

function minFreshPrice(prices: any): number | null {
  const list = (Array.isArray(prices) ? prices : prices ? [prices] : []).filter((p: any) => !isPriceStale(p));
  const nums = list.map((p: any) => Number(p.price)).filter((n: number) => Number.isFinite(n) && n > 0);
  return nums.length ? Math.min(...nums) : null;
}

export async function getBlogLinks(title: string, content: string): Promise<BlogLinks> {
  const fullText = `${title}\n${content}`;
  const lowText = lower(fullText);

  // Başlıktaki konular önce gelir
  const topics = [...detectTopics(title), ...detectTopics(fullText)].filter(
    (t, i, arr) => arr.findIndex((x) => x.productTerm === t.productTerm) === i
  ).slice(0, 3);

  const categorySlugs = Array.from(new Set(topics.map((t) => t.categorySlug)));

  const [catRes, brandRes] = await Promise.all([
    categorySlugs.length
      ? supabase.from('categories').select('name, slug').in('slug', categorySlugs)
      : Promise.resolve({ data: [] as { name: string; slug: string }[] }),
    supabase.from('brands').select('id, name').limit(2000),
  ]);

  const categories: LinkedCategory[] = categorySlugs
    .map((slug) => (catRes.data || []).find((c) => c.slug === slug))
    .filter((c): c is { name: string; slug: string } => !!c)
    .map((c) => ({ name: c.name, href: routes.category(c.slug) }));

  const nameMatches = (brandRes.data || [])
    // En az bir harf: "65" gibi sayısal marka adları "%65 indirim" metniyle eşleşmesin
    .filter((b) => b.name && b.name.length >= 2 && /[a-zçğıöşü]/.test(lower(b.name)) && !BRAND_DENYLIST.has(lower(b.name)))
    .filter((b) => containsWholeWord(lowText, lower(b.name)))
    .slice(0, 6);

  // "Anc", "Tws" gibi özellik adıyla açılmış markaları ele: en az MIN_BRAND_PRODUCTS ürünü olan markaya link ver
  const brandCounts = await Promise.all(
    nameMatches.map((b) => supabase.from('products').select('id', { count: 'exact', head: true }).eq('brand_id', b.id).is('canonical_id', null))
  );
  const matchedBrands = nameMatches.filter((_, i) => (brandCounts[i].count || 0) >= MIN_BRAND_PRODUCTS).slice(0, 3);

  const productSelect = 'title, slug, image_url, reviews_count, store_count, brand_id, brands(name), product_prices(price, last_updated_at, updated_at)';
  const queries: PromiseLike<{ data: any[] | null }>[] = [];
  if (matchedBrands.length) {
    queries.push(
      supabase.from('products').select(productSelect)
        .in('brand_id', matchedBrands.map((b) => b.id))
        .not('slug', 'is', null).is('canonical_id', null).neq('product_prices.product_url', '')
        .order('reviews_count', { ascending: false, nullsFirst: false })
        .limit(30)
    );
  }
  for (const topic of topics.slice(0, 2)) {
    queries.push(
      supabase.from('products').select(productSelect)
        .ilike('title', `%${topic.productTerm}%`)
        .not('slug', 'is', null).is('canonical_id', null).neq('product_prices.product_url', '')
        .order('reviews_count', { ascending: false, nullsFirst: false })
        .limit(30)
    );
  }
  // Yazının kendi bağlantı verdiği ürün sayfaları her zaman önce gelir (veri yazılarında örnek ürünler)
  const linkedSlugs = Array.from(new Set(Array.from(content.matchAll(/\]\(\/urunler\/([a-z0-9-]+)\)/g), (m) => m[1]))).slice(0, 8);
  const [linkedRes, ...results] = await Promise.all([
    linkedSlugs.length
      ? supabase.from('products').select(productSelect).in('slug', linkedSlugs).neq('product_prices.product_url', '')
      : Promise.resolve({ data: [] as any[] }),
    ...queries,
  ]);
  const linked = linkedSlugs
    .map((slug) => (linkedRes.data || []).find((p: any) => p.slug === slug))
    .filter(Boolean);
  const candidates = results.flatMap((r) => r.data || []);

  const brands: LinkedBrand[] = matchedBrands.map((b) => ({ name: b.name, href: routes.brand(brandSlug(b.name)) }));

  // Başlıkla en çok kelime paylaşan ürünler önce; fiyatı güncel olanlar öne
  const titleTokens = tokens(title);
  const seen = new Set<string>();
  const linkedItems = linked.map((p: any) => (seen.add(p.slug), { p, minPrice: minFreshPrice(p.product_prices), score: Infinity }));
  const products: LinkedProduct[] = [...linkedItems, ...candidates
    .filter((p) => (seen.has(p.slug) ? false : (seen.add(p.slug), true)))
    // "Akıllı saat" rehberinde "...Akıllı Saat Temizleme Seti" gibi aksesuarlar çıkmasın
    .filter((p) => !ACCESSORY_RE.test(lower(p.title || '')))
    .map((p) => {
      const overlap = Array.from(tokens(p.title)).filter((w) => titleTokens.has(w)).length;
      const minPrice = minFreshPrice(p.product_prices);
      const multiStore = (p.store_count || 0) >= 2 ? 8 : 0; // karşılaştırılabilen ürün öne
      return { p, minPrice, score: overlap * 10 + multiStore + (minPrice ? 5 : 0) + Math.min(p.reviews_count || 0, 1000) / 1000 };
    })
    .sort((a, b) => b.score - a.score)]
    .slice(0, linkedItems.length > 4 ? 6 : 4)
    .map(({ p, minPrice }) => ({
      title: p.title,
      href: routes.product(p.slug),
      imageUrl: p.image_url && p.image_url.startsWith('http') ? p.image_url.replace('http://', 'https://') : null,
      brand: (Array.isArray(p.brands) ? p.brands[0]?.name : p.brands?.name) || null,
      minPrice,
    }));

  return { categories, brands, products, topics: topics.map((t) => t.label) };
}
