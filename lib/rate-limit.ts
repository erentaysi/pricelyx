import { createHash } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';

// Vercel isteği yapanın IP'sini x-forwarded-for'un ilk değerine yazar.
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0].trim() : request.headers.get('x-real-ip')) || 'unknown';
}

/**
 * Veritabanındaki ortak sayaçla istek sınırı (bkz. 20261202070000_rate_limits.sql).
 * true = sınır aşıldı. Ham IP saklanmaz, özeti saklanır. Veritabanı hatasında istek engellenmez.
 */
export async function isRateLimited(scope: string, request: Request, max: number, windowSeconds: number): Promise<boolean> {
  const ipHash = createHash('sha256').update(clientIp(request)).digest('hex').slice(0, 32);
  const { data, error } = await supabaseAdmin.rpc('hit_rate_limit', {
    p_key: `${scope}:${ipHash}`,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error('[rate-limit]', scope, error.message);
    return false;
  }
  return data === true;
}

// Arama motoru ve bağlantı önizleme botları: tıklama istatistiğine yazılmaz.
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|curl|wget|python|axios|node-fetch|headless/i;
export function isBotUserAgent(ua: string | null): boolean {
  return !ua || BOT_UA.test(ua);
}

/**
 * İstek gerçekten bizim sayfamızdan mı geliyor? Tarayıcı kılığındaki botlar mağaza linklerini tek tek açıyor
 * (1 Ara 2026: aynı tarayıcı kimliğinden 42 tıklama, hepsi yönlendirensiz); onlar tıklama sayılmaz.
 * Sec-Fetch-Site'ı tarayıcı kendisi yazar, rel="noreferrer" olsa da gelir; eski tarayıcılar için Referer'a bakılır.
 */
export function isFromOwnSite(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'same-site';
  try {
    const host = new URL(request.headers.get('referer') || '').hostname;
    return host === new URL(request.url).hostname || /(^|\.)piinti\.com$/.test(host);
  } catch {
    return false;
  }
}
