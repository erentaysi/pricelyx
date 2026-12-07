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
  created_at: string;
};

const ITEMS = 5;
const MIN_ITEMS = 3;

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

async function gapItems(): Promise<ItemSlide[]> {
  const { data, error } = await supabaseAdmin.rpc('social_gap_candidates', { p_limit: 300 });
  if (error) throw new Error(`social_gap_candidates: ${error.message}`);
  // Yalnızca iki mağaza linkinde aynı model kodu olanlar (farklı modeli birleştiren eşleşmeler elenir);
  // her kategoriden en büyük farklı tek ürün.
  // Kategori az çıkarsa (ör. yalnız spor ürünleri) liste doğrulanmış diğer ürünlerle tamamlanır.
  const verified = (data || []).filter((r: any) => sameListing(r.cheapest_url, r.dearest_url));
  const seen = new Set<string>();
  const picks = verified.filter((r: any) => {
    const key = r.category_id == null ? r.slug : String(r.category_id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, ITEMS);
  for (const r of verified) {
    if (picks.length >= ITEMS) break;
    if (!picks.includes(r)) picks.push(r);
  }
  picks.sort((x: any, y: any) => Number(y.gap) - Number(x.gap));
  return picks.map((r: any, i: number) => ({
    type: 'item', rank: i + 1, title: shortTitle(r.title), image: httpsImage(r.image_url), slug: r.slug,
    price: Number(r.min_price), store: r.cheapest_store, refPrice: Number(r.max_price), refStore: r.dearest_store,
    pct: r.gap_pct, storeCount: r.store_count,
  }));
}

async function dropItems(): Promise<ItemSlide[]> {
  const { data, error } = await supabaseAdmin.rpc('social_drop_picks', { p_limit: ITEMS });
  if (error) throw new Error(`social_drop_picks: ${error.message}`);
  return (data || []).map((r: any, i: number) => ({
    type: 'item', rank: i + 1, title: shortTitle(r.title), image: httpsImage(r.image_url), slug: r.slug,
    price: Number(r.new_price), store: r.store, refPrice: Number(r.old_price), pct: r.drop_pct,
  }));
}

async function guideItems(iso: string) {
  // Konu, yılın gününe göre sırayla döner (aynı konu 15 günde bir).
  const dayOfYear = Math.floor((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${iso.slice(0, 4)}-01-01T00:00:00Z`)) / 86_400_000);
  for (let k = 0; k < GUIDE_TOPICS.length; k++) {
    const topic = GUIDE_TOPICS[(dayOfYear + k) % GUIDE_TOPICS.length];
    const products = await getGuideProducts(topic);
    if (!products) throw new Error(`rehber verisi alınamadı: ${topic.slug}`);
    const picks = products.filter((p) => p.cheapest_store).sort((a, b) => a.min_price - b.min_price).slice(0, ITEMS);
    if (picks.length >= MIN_ITEMS) {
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

export async function buildPost(iso: string, kind: SocialKind = kindForDate(iso)) {
  const date = trLongDate(iso);
  let items: ItemSlide[] = [];
  let headline = '';
  let sub = '';
  let title = '';
  let intro = '';
  let lines: string[] = [];
  let finalKind = kind;

  if (kind === 'fiyat-dususu') {
    items = await dropItems();
    if (items.length < MIN_ITEMS) finalKind = 'fiyat-farki'; // yeterli doğrulanmış düşüş yoksa farka geç
    else {
      headline = 'Fiyatı düşenler';
      sub = `Son günlerde en çok ucuzlayan ${items.length} ürün`;
      title = `Fiyatı düşenler · ${date}`;
      intro = `📉 Son günlerde fiyatı en çok düşen ${items.length} ürün:`;
      lines = items.map((it) => `${it.rank}. ${it.title}: ${trTL(it.refPrice!)} → ${trTL(it.price)} (%${it.pct} düşüş, ${it.store})`);
    }
  }

  if (finalKind === 'rehber') {
    const g = await guideItems(iso);
    if (!g) finalKind = 'fiyat-farki';
    else {
      items = g.items;
      headline = `En ucuz ${g.topic.name.toLocaleLowerCase('tr-TR')}`;
      sub = `Güncel fiyatlarla ${items.length} seçenek`;
      title = `En ucuz ${g.topic.name.toLocaleLowerCase('tr-TR')} · ${date}`;
      intro = `🔎 Bugünün en ucuz ${g.topic.plural.toLocaleLowerCase('tr-TR')}:`;
      lines = items.map((it) => `${it.rank}. ${it.title}: ${trTL(it.price)} (${it.store})`);
    }
  }

  if (finalKind === 'fiyat-farki') {
    items = await gapItems();
    headline = 'Aynı ürün, farklı fiyat';
    sub = `Mağazalar arasında en büyük ${items.length} fiyat farkı`;
    title = `Aynı ürün, farklı fiyat · ${date}`;
    intro = `⚖️ Aynı ürün, farklı mağaza, farklı fiyat. Bugün en büyük ${items.length} fark:`;
    lines = items.map((it) => `${it.rank}. ${it.title}: ${it.store} ${trTL(it.price)}, ${it.refStore} ${trTL(it.refPrice!)} (%${it.pct} fark)`);
  }

  if (items.length < MIN_ITEMS) return null;

  const slides: Slide[] = [
    { type: 'cover', kind: finalKind, headline, sub, date },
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

  return { post_date: iso, kind: finalKind, title, slides, caption };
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
