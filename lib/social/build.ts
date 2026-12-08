import { supabaseAdmin } from '@/lib/supabase';
import { GUIDE_TOPICS } from '@/lib/guides/topics';
import { getGuideProducts } from '@/lib/guides/data';
import { sameListing } from '@/lib/social/listing-match';

/**
 * Günlük sosyal medya gönderisi: gerçek fiyat verisinden carousel slaytları + açıklama metni.
 * Rakamlar gönderi üretildiği anda dondurulur (social_posts), görseller ve video aynı satırdan çizilir.
 */

export type SocialKind = 'fiyat-farki' | 'fiyat-dususu' | 'rehber';

export type ItemSlide = {
  type: 'item';
  rank: number;
  title: string;
  image: string | null;
  slug: string;
  price: number;          // en ucuz / yeni fiyat
  store: string;          // en ucuz mağaza / fiyatı düşen mağaza
  refPrice?: number;      // en pahalı / eski fiyat
  refStore?: string;      // en pahalı mağaza
  pct?: number;           // fark ya da düşüş yüzdesi
  storeCount?: number;
};
export type CoverSlide = { type: 'cover'; kind: SocialKind; headline: string; sub: string; date: string };
export type OutroSlide = { type: 'outro'; line: string };
export type Slide = CoverSlide | ItemSlide | OutroSlide;

export type SocialPostRow = {
  id: string;
  post_date: string;
  kind: SocialKind;
  title: string;
  slides: Slide[];
  caption: string;
  status: string;
  video_url?: string | null;
  reel_slides?: Slide[] | null;
  reel_caption?: string | null;
  created_at: string;
};

const ITEMS = 5;
const MIN_ITEMS = 3;
const REEL_ITEMS = 3; // Reels kısa: carousel'den farklı 3 ürün

export const trTL = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: n < 100 ? 2 : 0 }).format(n) + ' TL';

/** Türkiye tarihi (YYYY-MM-DD) */
export function trDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(d);
}
const trLongDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });

const shortTitle = (t: string, max = 90) => {
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : s.slice(0, s.lastIndexOf(' ', max) > 40 ? s.lastIndexOf(' ', max) : max).trim() + '…';
};
const httpsImage = (u: string | null) => (!u ? null : u.startsWith('//') ? `https:${u}` : u.replace(/^http:\/\//, 'https://'));

/** Haftanın gününe göre tür: Pzt/Per/Paz fiyat farkı, Sal/Cum fiyat düşüşü, Çar/Cmt rehber. */
export function kindForDate(iso: string): SocialKind {
  const day = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = Pazar
  if (day === 2 || day === 5) return 'fiyat-dususu';
  if (day === 3 || day === 6) return 'rehber';
  return 'fiyat-farki';
}

async function gapItems(limit: number, exclude: Set<string>): Promise<ItemSlide[]> {
  const { data, error } = await supabaseAdmin.rpc('social_gap_candidates', { p_limit: 300 });
  if (error) throw new Error(`social_gap_candidates: ${error.message}`);
  // Yalnızca iki mağaza linkinde aynı model kodu olanlar (farklı modeli birleştiren eşleşmeler elenir);
  // her kategoriden en büyük farklı tek ürün.
  // Kategori az çıkarsa (ör. yalnız spor ürünleri) liste doğrulanmış diğer ürünlerle tamamlanır.
  const verified = (data || []).filter((r: any) => !exclude.has(r.slug) && sameListing(r.cheapest_url, r.dearest_url));
  const seen = new Set<string>();
  const picks = verified.filter((r: any) => {
    const key = r.category_id == null ? r.slug : String(r.category_id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, limit);
  for (const r of verified) {
    if (picks.length >= limit) break;
    if (!picks.includes(r)) picks.push(r);
  }
  picks.sort((x: any, y: any) => Number(y.gap) - Number(x.gap));
  return picks.map((r: any, i: number) => ({
    type: 'item', rank: i + 1, title: shortTitle(r.title), image: httpsImage(r.image_url), slug: r.slug,
    price: Number(r.min_price), store: r.cheapest_store, refPrice: Number(r.max_price), refStore: r.dearest_store,
    pct: r.gap_pct, storeCount: r.store_count,
  }));
}

async function dropItems(limit: number, exclude: Set<string>): Promise<ItemSlide[]> {
  const { data, error } = await supabaseAdmin.rpc('social_drop_picks', { p_limit: 20 });
  if (error) throw new Error(`social_drop_picks: ${error.message}`);
  return (data || []).filter((r: any) => !exclude.has(r.slug)).slice(0, limit).map((r: any, i: number) => ({
    type: 'item', rank: i + 1, title: shortTitle(r.title), image: httpsImage(r.image_url), slug: r.slug,
    price: Number(r.new_price), store: r.store, refPrice: Number(r.old_price), pct: r.drop_pct,
  }));
}

/** skip: atlanacak konu sayısı (Reels, carousel'in konusunu atlayıp sıradakini alır). */
async function guideItems(iso: string, limit: number, skip = 0) {
  // Konu, yılın gününe göre sırayla döner (aynı konu 15 günde bir).
  const dayOfYear = Math.floor((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${iso.slice(0, 4)}-01-01T00:00:00Z`)) / 86_400_000);
  let found = 0;
  for (let k = 0; k < GUIDE_TOPICS.length; k++) {
    const topic = GUIDE_TOPICS[(dayOfYear + k) % GUIDE_TOPICS.length];
    const products = await getGuideProducts(topic);
    if (!products) throw new Error(`rehber verisi alınamadı: ${topic.slug}`);
    const picks = products.filter((p) => p.cheapest_store).sort((a, b) => a.min_price - b.min_price).slice(0, limit);
    if (picks.length >= MIN_ITEMS && found++ >= skip) {
      const items: ItemSlide[] = picks.map((p, i) => ({
        type: 'item', rank: i + 1, title: shortTitle(p.title), image: httpsImage(p.image_url), slug: p.slug,
        price: p.min_price, store: p.cheapest_store!, storeCount: p.store_count,
        ...(p.store_count > 1 && p.max_price > p.min_price ? { refPrice: p.max_price } : {}),
      }));
      return { topic, items };
    }
  }
  return null;
}

const HASHTAGS = '#piinti #fiyatkarşılaştırma #indirim #fırsat #alışveriş #enucuz';

type Content = { kind: SocialKind; title: string; slides: Slide[]; caption: string };

/**
 * Tek bir ürün seti (carousel ya da Reels). Yeterli ürün yoksa null.
 * exclude: gösterilmeyecek ürünler (Reels carousel'dekileri tekrar etmesin). guideSkip: rehberde atlanacak konu sayısı.
 */
async function buildContent(iso: string, kind: SocialKind, limit: number, exclude: Set<string>, guideSkip = 0): Promise<Content | null> {
  const date = trLongDate(iso);
  let items: ItemSlide[] = [];
  let headline = '';
  let sub = '';
  let title = '';
  let intro = '';
  let lines: string[] = [];

  if (kind === 'fiyat-dususu') {
    items = await dropItems(limit, exclude);
    headline = 'Fiyatı düşenler';
    sub = `Son günlerde en çok ucuzlayan ${items.length} ürün`;
    title = `Fiyatı düşenler · ${date}`;
    intro = `📉 Son günlerde fiyatı en çok düşen ${items.length} ürün:`;
    lines = items.map((it) => `${it.rank}. ${it.title}: ${trTL(it.refPrice!)} → ${trTL(it.price)} (%${it.pct} düşüş, ${it.store})`);
  } else if (kind === 'rehber') {
    const g = await guideItems(iso, limit, guideSkip);
    if (!g) return null;
    items = g.items;
    headline = `En ucuz ${g.topic.name.toLocaleLowerCase('tr-TR')}`;
    sub = `Güncel fiyatlarla ${items.length} seçenek`;
    title = `En ucuz ${g.topic.name.toLocaleLowerCase('tr-TR')} · ${date}`;
    intro = `🔎 Bugünün en ucuz ${g.topic.plural.toLocaleLowerCase('tr-TR')}:`;
    lines = items.map((it) => `${it.rank}. ${it.title}: ${trTL(it.price)} (${it.store})`);
  } else {
    items = await gapItems(limit, exclude);
    headline = 'Aynı ürün, farklı fiyat';
    sub = `Mağazalar arasında en büyük ${items.length} fiyat farkı`;
    title = `Aynı ürün, farklı fiyat · ${date}`;
    intro = `⚖️ Aynı ürün, farklı mağaza, farklı fiyat. Bugün en büyük ${items.length} fark:`;
    lines = items.map((it) => `${it.rank}. ${it.title}: ${it.store} ${trTL(it.price)}, ${it.refStore} ${trTL(it.refPrice!)} (%${it.pct} fark)`);
  }

  if (items.length < MIN_ITEMS) return null;

  const slides: Slide[] = [
    { type: 'cover', kind, headline, sub, date },
    ...items,
    { type: 'outro', line: 'Satın almadan önce fiyatı karşılaştır' },
  ];
  const caption = [
    intro,
    '',
    ...lines,
    '',
    `Fiyatlar ${date} tarihinde mağaza sitelerinden alındı; değişebilir. Tüm mağazaların güncel fiyatları: piinti.com`,
    '',
    HASHTAGS,
  ].join('\n');
  return { kind, title, slides, caption };
}

const itemSlugs = (c: Content) => new Set(c.slides.flatMap((s) => (s.type === 'item' ? [s.slug] : [])));

export async function buildPost(iso: string, kind: SocialKind = kindForDate(iso)) {
  const none = new Set<string>();
  // Carousel: günün türü; yeterli doğrulanmış veri yoksa fiyat farkına geçilir.
  const post = (kind !== 'fiyat-farki' ? await buildContent(iso, kind, ITEMS, none) : null)
    ?? await buildContent(iso, 'fiyat-farki', ITEMS, none);
  if (!post) return null;
  // Reels her gün "fiyatı düşenler": tek günler 3, çift günler 5 ürün (daha az varsa en az 3), carousel'de olmayanlar.
  // 3 düşüş bile yoksa eski kural: aynı türde carousel dışı ürünler, o da yoksa fiyat farkları.
  const shown = itemSlugs(post);
  const reelN = Number(iso.slice(8, 10)) % 2 ? REEL_ITEMS : 5;
  const reel = (await buildContent(iso, 'fiyat-dususu', reelN, shown))
    ?? (await buildContent(iso, post.kind, REEL_ITEMS, shown, 1))
    ?? (post.kind !== 'fiyat-farki' ? await buildContent(iso, 'fiyat-farki', REEL_ITEMS, shown) : null);
  return {
    post_date: iso, kind: post.kind, title: post.title, slides: post.slides, caption: post.caption,
    reel_slides: reel?.slides ?? null, reel_caption: reel?.caption ?? null,
  };
}

/** Günün gönderisini üretir; o gün için zaten varsa (force değilse) dokunmaz. */
export async function generateDailyPost(iso = trDate(), opts: { force?: boolean; kind?: SocialKind } = {}) {
  const { data: existing } = await supabaseAdmin.from('social_posts').select('id, kind').eq('post_date', iso);
  if (existing?.length && !opts.force) return { created: false, id: existing[0].id, kind: existing[0].kind };
  const post = await buildPost(iso, opts.kind);
  if (!post) return { created: false, reason: 'yeterli veri yok' };
  if (existing?.length) await supabaseAdmin.from('social_posts').delete().eq('post_date', iso).eq('status', 'draft');
  const { data, error } = await supabaseAdmin.from('social_posts').insert(post).select('id').single();
  if (error) throw new Error(`social_posts: ${error.message}`);
  return { created: true, id: data.id, kind: post.kind };
}
