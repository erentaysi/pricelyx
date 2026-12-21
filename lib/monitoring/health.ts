/**
 * Günlük sağlık kontrolü (docs/YOL-HARITASI-2027.md §6.3).
 * 9 Aralık 2026'da üretilmeyen sosyal gönderi ve 5 Aralık'tan beri başarısız Koçtaş güncellemesi ancak sorulunca
 * fark edildi. Bu kontroller sorun varsa sahibine tek e-posta gönderir (app/api/cron/health-check).
 */
import { supabaseAdmin } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';
import { SUPPORT_EMAIL } from '@/lib/contact';

export type Check = { name: string; ok: boolean; detail: string };

const REPO = 'erentaysi/pricelyx';
// GitHub iş akışları ve en fazla kaç saatte bir başarılı çalışmaları beklenir (GitHub zamanlaması saatlerce gecikebiliyor).
const WORKFLOWS: Array<{ file: string; label: string; maxHours: number }> = [
  { file: 'koctas_sync.yml', label: 'Koçtaş fiyat güncellemesi (GitHub)', maxHours: 36 },
  { file: 'barcode_feeds_sync.yml', label: 'D&R fiyat güncellemesi (GitHub)', maxHours: 36 },
  { file: 'social_reel.yml', label: 'Reels videosu (GitHub)', maxHours: 36 },
];
const PAGES = ['/', '/kategori/elektronik', '/marka/philips', '/blog', '/kampanyalar'];
const MIN_SYNC_ITEMS_24H = 1000; // son 24 saatte en az bu kadar mağaza fiyatı okunmalı (normalde 4.000–65.000)

export function trDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(d);
}

const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

async function checkSocial(evening: boolean): Promise<Check[]> {
  const today = trDate();
  const { data, error } = await supabaseAdmin.from('social_posts').select('id, video_url').eq('post_date', today).maybeSingle();
  if (error) return [{ name: 'Günün sosyal gönderisi', ok: false, detail: `okunamadı: ${error.message}` }];
  const out: Check[] = [{
    name: 'Günün sosyal gönderisi', ok: !!data,
    detail: data ? 'üretildi' : `${today} için gönderi yok (/admin/sosyal → "Bugünün gönderisini üret")`,
  }];
  if (evening && data) {
    out.push({ name: 'Günün Reels videosu', ok: !!data.video_url, detail: data.video_url ? 'hazır' : 'video üretilmedi (GitHub → Actions → Social Reel → Run workflow)' });
  }
  return out;
}

async function checkPriceSync(): Promise<Check> {
  const { data, error } = await supabaseAdmin.from('feed_sync_logs').select('items_processed, status')
    .not('vendor_id', 'is', null).gte('created_at', ago(24)).limit(2000);
  if (error) return { name: 'Mağaza fiyat güncellemesi', ok: false, detail: `okunamadı: ${error.message}` };
  const items = (data || []).reduce((s, r: any) => s + (Number(r.items_processed) || 0), 0);
  return {
    name: 'Mağaza fiyat güncellemesi', ok: items >= MIN_SYNC_ITEMS_24H,
    detail: `son 24 saatte ${items.toLocaleString('tr-TR')} fiyat okundu, ${(data || []).length} tur`,
  };
}

/** Son 24 saatte cron'ların kaydettiği hatalar (vendor_id boş satırlar), etikete göre gruplanmış. */
async function checkCronErrors(): Promise<Check> {
  const { data, error } = await supabaseAdmin.from('feed_sync_logs').select('error_details')
    .is('vendor_id', null).eq('status', 'error').gte('created_at', ago(24)).limit(500);
  if (error) return { name: 'Zamanlanmış işler', ok: false, detail: `okunamadı: ${error.message}` };
  const groups = new Map<string, { n: number; sample: string }>();
  for (const r of data || []) {
    const msg = String((r as any).error_details || '');
    const tag = msg.match(/^\[([^\]]+)\]/)?.[1] || 'diğer';
    const g = groups.get(tag) || { n: 0, sample: msg.slice(0, 160) };
    g.n++;
    groups.set(tag, g);
  }
  if (!groups.size) return { name: 'Zamanlanmış işler', ok: true, detail: 'son 24 saatte hata yok' };
  const lines = Array.from(groups.entries()).map(([tag, g]) => `${tag}: ${g.n} hata (ör. ${g.sample})`);
  return { name: 'Zamanlanmış işler', ok: false, detail: lines.join('; ') };
}

async function checkWorkflows(): Promise<Check[]> {
  return Promise.all(WORKFLOWS.map(async (w): Promise<Check> => {
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${w.file}/runs?per_page=5&exclude_pull_requests=true`, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' },
        cache: 'no-store', signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) return { name: w.label, ok: true, detail: `GitHub'a ulaşılamadı (${res.status}), kontrol atlandı` };
      const runs: any[] = (await res.json()).workflow_runs || [];
      const done = runs.filter((r) => r.status === 'completed');
      const last = done[0];
      if (!last) return { name: w.label, ok: false, detail: 'hiç tamamlanmış çalışma yok' };
      const hours = (Date.now() - new Date(last.created_at).getTime()) / 3600_000;
      if (last.conclusion !== 'success') {
        const streak = done.findIndex((r) => r.conclusion === 'success');
        return { name: w.label, ok: false, detail: `son çalışma başarısız (${streak === -1 ? `son ${done.length}` : streak} kez üst üste): ${last.html_url}` };
      }
      if (hours > w.maxHours) return { name: w.label, ok: false, detail: `${Math.round(hours)} saattir çalışmadı` };
      return { name: w.label, ok: true, detail: `son çalışma başarılı, ${Math.round(hours)} saat önce` };
    } catch (e: any) {
      return { name: w.label, ok: true, detail: `GitHub'a ulaşılamadı (${e?.message || e}), kontrol atlandı` };
    }
  }));
}

async function checkPages(): Promise<Check> {
  const bad: string[] = [];
  await Promise.all(PAGES.map(async (p) => {
    try {
      const res = await fetch(SITE_URL + p, { headers: { 'User-Agent': 'PiintiBot/1.0 (+https://piinti.com)' }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
      if (res.status !== 200) bad.push(`${p} → ${res.status}`);
    } catch (e: any) {
      bad.push(`${p} → ${e?.name === 'TimeoutError' ? 'zaman aşımı' : 'açılmadı'}`);
    }
  }));
  return { name: 'Ana sayfalar', ok: !bad.length, detail: bad.length ? bad.join(', ') : `${PAGES.length} sayfa açılıyor` };
}

/** Ziyaretçilerin "Yanlış fiyat bildir" ile gönderdiği, henüz bakılmamış bildirimler. */
async function checkPriceReports(): Promise<Check> {
  const { count, error } = await supabaseAdmin.from('price_reports').select('id', { count: 'exact', head: true }).eq('status', 'open');
  if (error) return { name: 'Fiyat bildirimleri', ok: false, detail: `okunamadı: ${error.message}` };
  const n = count ?? 0;
  return {
    name: 'Fiyat bildirimleri', ok: n === 0,
    detail: n ? `${n} açık bildirim var: ${SITE_URL}/admin/bildirimler` : 'açık bildirim yok',
  };
}

export async function runHealthChecks(opts: { evening: boolean }): Promise<Check[]> {
  const [social, sync, cron, flows, pages, reports] = await Promise.all([
    checkSocial(opts.evening), checkPriceSync(), checkCronErrors(), checkWorkflows(), checkPages(), checkPriceReports(),
  ]);
  return [...social, sync, cron, ...flows, pages, reports];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Sorun varsa sahibine (destek kutusu) tek e-posta. Gönderildiyse true. */
export async function emailHealthReport(checks: Check[]): Promise<boolean> {
  const problems = checks.filter((c) => !c.ok);
  if (!problems.length) return false;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_FROM_EMAIL;
  if (!key || !from) return false;
  const to = process.env.HEALTH_ALERT_EMAIL || SUPPORT_EMAIL;
  const subject = `Piinti: ${problems.length} sorun (${trDate()})`;
  const row = (c: Check) => `<li style="margin-bottom:8px"><b>${c.ok ? '✔' : '✖'} ${esc(c.name)}</b>: ${esc(c.detail)}</li>`;
  const html = `<p>Günlük sağlık kontrolünde sorun bulundu.</p><ul>${problems.map(row).join('')}</ul>`
    + `<p style="color:#64748b">Sorunsuz olanlar:</p><ul style="color:#64748b">${checks.filter((c) => c.ok).map(row).join('')}</ul>`;
  const text = problems.map((c) => `✖ ${c.name}: ${c.detail}`).join('\n');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(15000),
  });
  return res.ok;
}
