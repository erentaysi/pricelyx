/**
 * Haftalık otomatik blog yazısı: "Bu hafta fiyatı düşen ürünler".
 *
 * Neden haftalık, neden yapay zekâsız: Ağustos 2026'ya kadar n8n her gün yapay zekâyla "fiyatı düşenler" yazısı üretti;
 * veri olmayan günlerde "eski fiyatı TL, yeni fiyatı TL" gibi boş yazılar yayınlandı ve hepsi silindi
 * (docs/blog-durum-tespiti.md). Burada her cümledeki her rakam veritabanından gelir; yeterli gerçek düşüş yoksa
 * yazı hiç üretilmez. Günlük kısa ömürlü fırsatlar Telegram ve Reels'te kalır.
 *
 * Kaynak: social_drop_cache (pg_cron, 6 saatte bir: mağazanın kendi fiyat geçmişine göre gerçek düşüşler).
 * Her ürün yazıya girmeden önce mağazadaki güncel fiyatla yeniden kontrol edilir: düşüş geri alındıysa ürün atlanır.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { isListedBlog } from '@/app/blog/_lib/quality';
import { isPriceStale } from '@/lib/price-utils';

export const WEEKLY_MIN_PRODUCTS = 5;
const WEEKLY_MAX_PRODUCTS = 10;

const TZ = 'Europe/Istanbul';
const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n));
const day = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString('tr-TR', { timeZone: TZ, ...opts });

/** Pazartesi başlayan haftanın başı ve sonu (İstanbul saatine göre). */
export function weekRange(now = new Date()) {
  const ist = new Date(now.toLocaleString('en-US', { timeZone: TZ }));
  const dow = (ist.getDay() + 6) % 7; // Pazartesi 0
  const start = new Date(ist); start.setDate(ist.getDate() - dow); start.setHours(12, 0, 0, 0);
  const end = new Date(start); end.setDate(start.getDate() + 6);
  return { start, end };
}

export type WeeklyPost = { title: string; slug: string; excerpt: string; content: string; image_url: string | null; productCount: number };
export type WeeklyResult = { post: WeeklyPost | null; reason?: string; candidates: number };

type Item = {
  slug: string; title: string; image_url: string | null; store: string;
  old_price: number; new_price: number; drop_pct: number; current: number;
  store_count: number; best_price: number | null; best_store: string | null; category: string | null; brand: string | null;
};

export async function buildWeeklyDropsPost(db: SupabaseClient, now = new Date()): Promise<WeeklyResult> {
  const { data: rows, error } = await db.from('social_drop_cache')
    .select('slug, title, image_url, store, old_price, new_price, drop_pct').order('rn').limit(40);
  if (error) throw new Error(`social_drop_cache okunamadı: ${error.message}`);

  // Aynı ürün birden çok kez olabilir (birleştirilmemiş kopyalar): ilkini al.
  const seen = new Set<string>();
  const drops = (rows || []).filter((r: any) => r.slug && !seen.has(r.slug) && seen.add(r.slug));
  if (!drops.length) return { post: null, reason: 'önbellekte fiyat düşüşü yok', candidates: 0 };

  const { data: products, error: pErr } = await db.from('products')
    .select('slug, title, image_url, store_count, best_price, categories(name), brands(name), product_prices(price, product_url, updated_at, last_updated_at, vendors(name, blocked_since))')
    .in('slug', drops.map((d: any) => d.slug)).is('canonical_id', null);
  if (pErr) throw new Error(`ürünler okunamadı: ${pErr.message}`);
  const bySlug = new Map((products || []).map((p: any) => [p.slug, p]));

  const items: Item[] = [];
  for (const d of drops as any[]) {
    const p: any = bySlug.get(d.slug);
    if (!p) continue;
    const prices = (p.product_prices || []).filter((x: any) => x.product_url && Number(x.price) > 0 && !isPriceStale(x));
    const name = (x: any) => (Array.isArray(x.vendors) ? x.vendors[0]?.name : x.vendors?.name) || null;
    const here = prices.filter((x: any) => name(x) === d.store).map((x: any) => Number(x.price));
    if (!here.length) continue;
    const current = Math.min(...here);
    const oldPrice = Number(d.old_price);
    // Düşüş hâlâ geçerli mi: mağazadaki güncel fiyat eski fiyatın en az %5 altında olmalı.
    if (!(current <= oldPrice * 0.95)) continue;
    const best = prices.reduce((a: any, b: any) => (Number(b.price) < Number(a.price) ? b : a), prices[0]);
    const one = (x: any) => (Array.isArray(x) ? x[0] : x);
    items.push({
      slug: d.slug, title: p.title, image_url: p.image_url || d.image_url || null, store: d.store,
      old_price: oldPrice, new_price: Number(d.new_price), drop_pct: Math.round((1 - current / oldPrice) * 100), current,
      store_count: new Set(prices.map(name).filter(Boolean)).size,
      best_price: best ? Number(best.price) : null, best_store: best ? name(best) : null,
      category: one(p.categories)?.name || null, brand: one(p.brands)?.name || null,
    });
    if (items.length >= WEEKLY_MAX_PRODUCTS) break;
  }

  if (items.length < WEEKLY_MIN_PRODUCTS) {
    return { post: null, reason: `yalnız ${items.length} geçerli düşüş var (en az ${WEEKLY_MIN_PRODUCTS} gerekir)`, candidates: drops.length };
  }

  items.sort((a, b) => b.drop_pct - a.drop_pct);
  const { start, end } = weekRange(now);
  const range = start.getMonth() === end.getMonth()
    ? `${day(start, { day: 'numeric' })}–${day(end, { day: 'numeric', month: 'long', year: 'numeric' })}`
    : `${day(start, { day: 'numeric', month: 'long' })} – ${day(end, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const isoDay = start.toLocaleDateString('en-CA', { timeZone: TZ });
  const top = items[0];
  const stores = Array.from(new Set(items.map((i) => i.store)));
  const cats = Array.from(new Set(items.map((i) => i.category).filter(Boolean))) as string[];
  const today = day(now, { day: 'numeric', month: 'long', year: 'numeric' });

  const title = `Bu Hafta Fiyatı Düşen ${items.length} Ürün (${range})`;
  const excerpt = `${range} haftasında mağaza fiyatı gerçekten düşen ${items.length} ürün. En büyük düşüş %${top.drop_pct} ile ${top.title.slice(0, 60)}.`;

  const lines: string[] = [];
  lines.push(
    `Bu hafta Piinti'nin takip ettiği mağazalarda fiyatı en çok düşen ${items.length} ürünü topladık. ` +
    `Listedeki her düşüş, aynı mağazanın birkaç gün önceki kendi fiyatına göre hesaplandı; "liste fiyatı" ya da üstü çizili fiyat değil, mağazanın gerçekten uyguladığı fiyat.`,
    '',
    `Bu haftanın en büyük düşüşü **%${top.drop_pct}** ile ${top.store} mağazasındaki ${top.title}: ` +
    `${tl(top.old_price)} TL'den ${tl(top.current)} TL'ye indi. ` +
    `Listede ${stores.length} farklı mağaza${cats.length ? ` ve ${cats.slice(0, 3).join(', ')} gibi kategoriler` : ''} var.`,
    '',
    '| # | Ürün | Mağaza | Önceki fiyat | Şimdi | Düşüş |',
    '|---|---|---|---|---|---|',
    ...items.map((i, n) => `| ${n + 1} | [${i.title.replace(/\|/g, '/')}](/urunler/${i.slug}) | ${i.store} | ${tl(i.old_price)} TL | ${tl(i.current)} TL | %${i.drop_pct} |`),
    '',
  );
  items.forEach((i, n) => {
    lines.push(`## ${n + 1}. ${i.title}`, '');
    let p = `${i.store} mağazasında fiyatı ${tl(i.old_price)} TL'den **${tl(i.current)} TL**'ye indi (%${i.drop_pct} düşüş).`;
    if (i.store_count > 1 && i.best_price && i.best_store && i.best_store !== i.store && i.best_price < i.current) {
      p += ` Aynı ürün şu an ${i.store_count} mağazada satılıyor ve en ucuzu ${tl(i.best_price)} TL ile ${i.best_store}; yani düşüşe rağmen başka mağazada daha ucuz.`;
    } else if (i.store_count > 1) {
      p += ` Ürün ${i.store_count} mağazada satılıyor ve şu an en ucuz fiyat bu mağazada.`;
    } else {
      p += ` Şu an yalnızca bu mağazada fiyatını görebiliyoruz.`;
    }
    lines.push(p, '', `[Mağaza fiyatlarını ve fiyat geçmişini gör](/urunler/${i.slug})`, '');
  });
  lines.push(
    '## Bu liste nasıl hazırlandı?',
    '',
    `Fiyatlar mağazaların kendi sitelerinden ve ürün listelerinden alınır. Bir ürün, aynı mağazadaki fiyatı son günlerde en az %5 düştüyse ve yazının hazırlandığı ${today} tarihinde düşük fiyat hâlâ geçerliyse listeye girer. ` +
    'Fiyatlar gün içinde değişebilir; satın almadan önce mağaza sayfasındaki fiyatı kontrol edin. Günlük fırsatlar için [Telegram kanalımıza](https://t.me/piinti) katılabilir, tüm düşüşleri [Kampanyalar](/kampanyalar) sayfasında görebilirsiniz.',
  );

  const content = lines.join('\n');
  const slug = `bu-hafta-fiyati-dusenler-${isoDay}`;
  if (!isListedBlog(content, slug)) return { post: null, reason: 'kalite kontrolünden geçmedi', candidates: drops.length };
  return { post: { title, slug, excerpt, content, image_url: top.image_url, productCount: items.length }, candidates: drops.length };
}
