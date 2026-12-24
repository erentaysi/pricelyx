/**
 * Haftalık Google raporu (Search Console + Analytics): app/api/cron/google-report her çarşamba sahibine Telegram'dan atar.
 * Yalnız okuma izni (GOOGLE_REPORT_*). Search Console son 2-3 günü eksik verdiği için en az 3 gün önce biten
 * son tam hafta (pazartesi-pazar) bir önceki haftayla karşılaştırılır.
 */
type Fetch = (url: string, init?: any) => Promise<any>;
export type ReportEnv = { clientId: string; clientSecret: string; refreshToken: string; gaProperty: string };
type Week = { start: string; end: string };

const SITE = 'sc-domain:piinti.com';
const DAY = 864e5;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function reportWeeks(now: number): { last: Week; prev: Week } {
  const limit = Date.parse(iso(now + 3 * 3600_000)) - 3 * DAY; // İstanbul günü, 3 gün geri
  const sunday = limit - (new Date(limit).getUTCDay() * DAY); // pazar = 0
  const week = (end: number): Week => ({ start: iso(end - 6 * DAY), end: iso(end) });
  return { last: week(sunday), prev: week(sunday - 7 * DAY) };
}

/** Son 28 günde Google'da görünen ürün sayfaları: slug → gösterim (yalnız Search Console okunur). */
export async function searchedProductSlugs(env: Omit<ReportEnv, 'gaProperty'>, now = Date.now(), fetchImpl: Fetch = fetch): Promise<Map<string, number>> {
  const pages = await searchedProductPages(env, now, fetchImpl);
  return new Map(Array.from(pages, ([slug, v]) => [slug, v.impressions]));
}

/** Aynı liste, ortalama sırayla birlikte (gösterime göre ağırlıklı). */
export async function searchedProductPages(env: Omit<ReportEnv, 'gaProperty'>, now = Date.now(), fetchImpl: Fetch = fetch): Promise<Map<string, { impressions: number; position: number }>> {
  const post = async (url: string, init: any) => {
    const res = await fetchImpl(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000), method: 'POST', ...init });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Search Console ${res.status}`);
    return json;
  };
  const { access_token } = await post('https://oauth2.googleapis.com/token', {
    body: new URLSearchParams({ client_id: env.clientId, client_secret: env.clientSecret, refresh_token: env.refreshToken, grant_type: 'refresh_token' }),
  });
  const { rows = [] } = await post(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ startDate: iso(now - 30 * DAY), endDate: iso(now - 2 * DAY), dimensions: ['page'], rowLimit: 25000 }),
  });
  const out = new Map<string, { impressions: number; position: number }>();
  for (const r of rows) {
    const slug = /\/urunler\/([^/?#]+)/.exec(r.keys[0])?.[1];
    if (!slug) continue;
    const o = out.get(slug) || { impressions: 0, position: 0 };
    const impressions = o.impressions + r.impressions;
    out.set(slug, { impressions, position: impressions ? (o.position * o.impressions + (r.position || 0) * r.impressions) / impressions : 0 });
  }
  return out;
}

const n = (v: number) => Math.round(v).toLocaleString('tr-TR');
const dec = (v: number) => v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function change(cur: number, prev: number) {
  if (prev < 10) return ''; // çok küçük sayıdan yüzde yanıltır (2 → 141 = %6950)
  const pct = Math.round(((cur - prev) / prev) * 100);
  return pct === 0 ? ' (aynı)' : pct > 0 ? ` (▲ %${pct})` : ` (▼ %${-pct})`;
}
const trDay = (d: string) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(d));

export async function buildGoogleReport(env: ReportEnv, now = Date.now(), fetchImpl: Fetch = fetch): Promise<string> {
  const call = async (label: string, url: string, init: any) => {
    const res = await fetchImpl(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000), method: 'POST', ...init });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`${label} ${res.status}: ${json?.error_description || json?.error?.message || json?.error || 'cevap yok'}`);
    return json;
  };
  const token = (await call('Google izni', 'https://oauth2.googleapis.com/token', {
    body: new URLSearchParams({ client_id: env.clientId, client_secret: env.clientSecret, refresh_token: env.refreshToken, grant_type: 'refresh_token' }),
  })).access_token;
  const post = (label: string, url: string, body: unknown) =>
    call(label, url, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const { last, prev } = reportWeeks(now);
  const search = async (w: Week, dimensions: string[], rowLimit = 1): Promise<any[]> =>
    (await post('Search Console', `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`,
      { startDate: w.start, endDate: w.end, dimensions, rowLimit })).rows || [];
  // Yalnız Türkiye: Çin/Singapur/ABD ziyaretlerinin çoğu bot
  const visits = async (w: Week) => {
    const json = await post('Analytics', `https://analyticsdata.googleapis.com/v1beta/properties/${env.gaProperty}:runReport`, {
      dateRanges: [{ startDate: w.start, endDate: w.end }],
      dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }],
      dimensionFilter: { filter: { fieldName: 'countryId', stringFilter: { value: 'TR' } } },
    });
    const by: Record<string, number> = {};
    for (const r of json.rows || []) by[r.dimensionValues[0].value] = Number(r.metricValues[0].value);
    return { total: Object.values(by).reduce((a, b) => a + b, 0), ai: by['AI Assistant'] || 0 };
  };

  const [cur, old, queries, v, vOld] = await Promise.all([
    search(last, []), search(prev, []), search(last, ['query'], 1000), visits(last), visits(prev),
  ]);
  const zero = { clicks: 0, impressions: 0, position: 0 };
  const c = cur[0] || zero, p = old[0] || zero;
  const top = queries.filter((q) => q.clicks > 0).sort((a, b) => b.clicks - a.clicks).slice(0, 5);
  // İlk sayfanın hemen altı: biraz iyileştirmeyle tıklama getirebilecek aramalar
  const near = queries.filter((q) => q.position > 7 && q.position <= 20 && q.impressions >= 10)
    .sort((a, b) => b.impressions - a.impressions).slice(0, 5);

  const lines = [
    '📊 Piinti haftalık Google raporu',
    `${trDay(last.start)} - ${trDay(last.end)} (önceki haftaya göre)`,
    '',
    `🔎 Google'dan tıklama: ${n(c.clicks)}${change(c.clicks, p.clicks)}, günde ${dec(c.clicks / 7)}`,
    `👀 Google'da görünme: ${n(c.impressions)}${change(c.impressions, p.impressions)}`,
    `📍 Ortalama sıra: ${dec(c.position)}${p.position ? ` (önceki ${dec(p.position)}, küçük olan iyi)` : ''}`,
    `👥 Türkiye'den ziyaret: ${n(v.total)}${change(v.total, vOld.total)}`,
    `🤖 ChatGPT gibi asistanlardan: ${n(v.ai)}${change(v.ai, vOld.ai)}`,
  ];
  if (top.length) lines.push('', 'En çok tıklanan aramalar:', ...top.map((q) => `• ${q.keys[0]}: ${n(q.clicks)} tıklama`));
  if (near.length) lines.push('', 'Öne itilebilecek aramalar:', ...near.map((q) => `• ${q.keys[0]}: ${dec(q.position)}. sıra, ${n(q.impressions)} görünme`));
  return lines.join('\n').slice(0, 4000);
}
