/**
 * Vercel Cron'un yerine geçer (Coolify'da "cron" servisi). Görev listesi tek yerde: vercel.json. Saatler UTC.
 * CRON_ENABLED=1 değilse hiçbir görev çalışmaz: deneme sunucusu, Vercel hâlâ yayındayken işleri ikinci kez yapmasın.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Tek cron alanı: "*", "*\/10", "5", "1,16", "1-5" */
export function fieldMatches(field, value) {
  return field.split(',').some((part) => {
    const m = /^(?:\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part);
    if (!m) throw new Error(`Anlaşılmayan cron alanı: ${field}`);
    const step = Number(m[3] || 1);
    if (m[1] === undefined) return value % step === 0;
    const from = Number(m[1]);
    const to = m[2] === undefined ? from : Number(m[2]);
    return value >= from && value <= to && (value - from) % step === 0;
  });
}

export function isDue(schedule, date) {
  const [min, hour, dom, month, dow] = schedule.trim().split(/\s+/);
  return fieldMatches(min, date.getUTCMinutes()) && fieldMatches(hour, date.getUTCHours())
    && fieldMatches(dom, date.getUTCDate()) && fieldMatches(month, date.getUTCMonth() + 1) && fieldMatches(dow, date.getUTCDay());
}

/** Ağır işler ayrı süreçte: mağaza okuması ziyaretçilere hizmet eden siteyi yavaşlatmasın. */
export function targetFor(path, { web, worker }) {
  return (/^\/api\/cron\/(sync-xml|refresh-sitemap)\b/.test(path) ? worker : web) + path;
}

async function run(path, env) {
  const url = targetFor(path, { web: env.WEB_URL || 'http://web:3000', worker: env.WORKER_URL || 'http://worker:3000' });
  const started = Date.now();
  try {
    const res = await fetch(url, { headers: { authorization: `Bearer ${env.CRON_SECRET}` }, signal: AbortSignal.timeout(300_000) });
    await res.arrayBuffer();
    console.log(`${new Date().toISOString()} ${path} HTTP ${res.status} ${Date.now() - started} ms`);
  } catch (e) {
    console.error(`${new Date().toISOString()} ${path} HATA ${e?.cause?.code || e?.name || e}`);
  }
}

function main() {
  const { crons } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  crons.forEach((c) => isDue(c.schedule, new Date())); // bozuk satır varsa açılışta patlasın
  const enabled = process.env.CRON_ENABLED === '1';
  if (enabled && !process.env.CRON_SECRET) throw new Error('CRON_SECRET tanımlı değil');
  console.log(enabled ? `${crons.length} görev etkin` : 'CRON_ENABLED=1 değil: görevler kapalı');
  let last = Math.floor(Date.now() / 60_000);
  setInterval(() => {
    const now = Math.floor(Date.now() / 60_000);
    // Dakika atlanırsa (yoğun sunucu) aradaki dakikalar da işlenir, en çok 5
    for (let m = Math.max(last + 1, now - 4); m <= now; m++) {
      if (enabled) crons.filter((c) => isDue(c.schedule, new Date(m * 60_000))).forEach((c) => run(c.path, process.env));
    }
    last = Math.max(last, now);
  }, 10_000);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
