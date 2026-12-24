import type { SupabaseClient } from '@supabase/supabase-js';

// 13 Aralık 2026 gecesine kadar botlar da sayılıyordu (Hepsiburada'nın 556 tıklamasının çoğu Meta botu); öncesi rapora girmez.
export const RELIABLE_FROM = '2026-12-14';
export const PERIODS = [7, 30, 90];

const DAY = 86_400_000;
const TR_OFFSET = 3 * 3_600_000; // Türkiye yıl boyu UTC+3

export interface ClickRow {
  clicked_at: string;
  session_id: string | null;
  is_affiliate: boolean | null;
  vendor_id: number | null;
  product_id: string | null;
  vendors: { name: string } | null;
  products: { title: string; slug: string | null } | null;
}

const trDay = (t: number) => new Date(t + TR_OFFSET).toISOString().slice(0, 10);

/** Bugün dahil son `days` takvim günü (Türkiye saati), güvenilir kaydın başladığı günden öncesine inmez. */
export function periodDays(days: number, now = new Date()): string[] {
  const list: string[] = [];
  for (let i = days - 1; i >= 0; i--) list.push(trDay(now.getTime() - i * DAY));
  return list.filter((d) => d >= RELIABLE_FROM);
}

/** Mağaza, ürün ve gün özeti. `ownSession`: yöneticinin kendi tarayıcısı; verilirse onun tıklamaları sayılmaz. */
export function summarizeClicks(rows: ClickRow[], days: string[], ownSession?: string | null) {
  const counted = ownSession ? rows.filter((r) => r.session_id !== ownSession) : rows;
  const daily = new Map(days.map((d) => [d, 0]));
  const stores = new Map<string, { name: string; clicks: number; affiliate: number; sessions: Set<string> }>();
  const products = new Map<string, { title: string; slug: string | null; clicks: number }>();
  const sessions = new Set<string>();
  let affiliate = 0;

  for (const r of counted) {
    const day = trDay(Date.parse(r.clicked_at));
    if (daily.has(day)) daily.set(day, daily.get(day)! + 1);
    const key = String(r.vendor_id);
    const s = stores.get(key) || { name: r.vendors?.name || 'Bilinmeyen mağaza', clicks: 0, affiliate: 0, sessions: new Set<string>() };
    s.clicks++;
    if (r.is_affiliate) { s.affiliate++; affiliate++; }
    if (r.session_id) { s.sessions.add(r.session_id); sessions.add(r.session_id); }
    stores.set(key, s);
    if (r.product_id) {
      const p = products.get(r.product_id) || { title: r.products?.title || 'Ürün silinmiş', slug: r.products?.slug || null, clicks: 0 };
      p.clicks++;
      products.set(r.product_id, p);
    }
  }

  return {
    total: counted.length,
    visitors: sessions.size,
    affiliate,
    ownClicks: rows.length - counted.length,
    daily: Array.from(daily, ([day, clicks]) => ({ day, clicks })),
    stores: Array.from(stores.values(), (s) => ({ name: s.name, clicks: s.clicks, visitors: s.sessions.size, affiliate: s.affiliate }))
      .sort((a, b) => b.clicks - a.clicks || a.name.localeCompare(b.name, 'tr')),
    products: Array.from(products.values()).sort((a, b) => b.clicks - a.clicks).slice(0, 10),
  };
}

export type ClickSummary = ReturnType<typeof summarizeClicks>;

/** Dönemin bütün tıklamaları. Supabase bir istekte en çok 1.000 satır verdiği için sayfa sayfa okunur. */
export async function loadClicks(db: SupabaseClient, since: string): Promise<ClickRow[]> {
  const PAGE = 1000;
  const rows: ClickRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('clicks')
      .select('clicked_at, session_id, is_affiliate, vendor_id, product_id, vendors(name), products(title, slug)')
      .gte('clicked_at', `${since}T00:00:00+03:00`)
      .order('clicked_at')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data || []) as unknown as ClickRow[]));
    if (!data || data.length < PAGE) return rows;
  }
}
