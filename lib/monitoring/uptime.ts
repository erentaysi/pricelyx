/**
 * Site çökme alarmı (docs/YOL-HARITASI-2027.md §6.3): app/api/cron/uptime 10 dakikada bir çağırır.
 * GitHub'daki uptime.yml yedektir (Vercel tümden çökerse), ama GitHub zamanlaması günde bir-iki kez çalışıyor.
 *
 * "Haber verildi mi?" bilgisi veritabanında tutulmaz, çünkü çöken genelde veritabanıdır: alarm mesajı sahibin
 * Telegram sohbetine sabitlenir. Sabit mesaj duruyorsa sorun bildirilmiştir; site düzelince kaldırılır.
 */
export const DOWN_PREFIX = '🚨 piinti.com sorunlu';
const PATHS = ['/', '/urunler?q=kahve', '/kategori/ev-yasam'];
const SLOW_MS = 12_000;
const TIMEOUT_MS = 20_000;
const RETRY_WAIT_MS = 45_000;

type Fetch = (url: string, init?: any) => Promise<any>;
export type UptimeDeps = {
  siteUrl: string; token: string; chatId: string; test?: boolean;
  fetchImpl?: Fetch; wait?: (ms: number) => Promise<void>; now?: () => number;
};

async function probe(siteUrl: string, fetchImpl: Fetch, now: () => number): Promise<string[]> {
  const results = await Promise.all(PATHS.map(async (p) => {
    const start = now();
    try {
      // Önbelleği atlamak için rastgele parametre
      const url = `${siteUrl}${p}${p.includes('?') ? '&' : '?'}_up=${Math.random().toString(36).slice(2)}`;
      const res = await fetchImpl(url, { headers: { 'User-Agent': 'piinti-uptime' }, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
      const html = await res.text();
      const ms = now() - start;
      if (res.status !== 200) return `• ${p} → hata ${res.status}`;
      // Veritabanı cevap vermeyince arama 200 döner ama hata metni gösterir
      if (html.includes('yüklenemedi')) return `• ${p} → açılıyor ama ürünler yüklenemiyor (veritabanı yavaş)`;
      if (ms > SLOW_MS) return `• ${p} → çok yavaş (${Math.round(ms / 1000)} sn)`;
      return null;
    } catch (e: any) {
      return `• ${p} → ${e?.name === 'TimeoutError' ? `${TIMEOUT_MS / 1000} saniyede açılmadı` : 'açılmadı'}`;
    }
  }));
  return results.filter((r): r is string => r !== null);
}

/** Sahibin Telegram sohbetine bot çağrısı; Telegram "ok" demezse hata fırlatır. */
export function ownerTelegram(token: string, chatId: string, fetchImpl: Fetch = fetch) {
  return async (method: string, body: Record<string, unknown>) => {
    const res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
      body: JSON.stringify({ chat_id: chatId, ...body }), signal: AbortSignal.timeout(10_000),
    });
    const json = await res.json().catch(() => null);
    if (!json?.ok) throw new Error(`Telegram ${method}: ${json?.description || res.status}`);
    return json.result;
  };
}

export async function runUptime(deps: UptimeDeps) {
  const { siteUrl, token, chatId, test = false } = deps;
  const fetchImpl: Fetch = deps.fetchImpl || fetch;
  const wait = deps.wait || ((ms: number) => new Promise<void>((r) => { setTimeout(r, ms); }));
  const now = deps.now || Date.now;

  const tg = ownerTelegram(token, chatId, fetchImpl);
  const send = (text: string) => tg('sendMessage', { text, disable_web_page_preview: true });

  let problems = await probe(siteUrl, fetchImpl, now);
  if (problems.length) { // yanlış alarm olmasın: bir kez daha dene
    await wait(RETRY_WAIT_MS);
    problems = await probe(siteUrl, fetchImpl, now);
  }

  const pinned = (await tg('getChat', {})).pinned_message;
  const alarm = pinned?.text?.startsWith(DOWN_PREFIX) ? pinned : null;
  let sent: 'down' | 'up' | 'test' | null = null;

  if (problems.length && !alarm) {
    const hour = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(now());
    const msg = await send(`${DOWN_PREFIX}\n\n${problems.join('\n')}\n\nKontrol: ${hour}`);
    await tg('pinChatMessage', { message_id: msg.message_id, disable_notification: true });
    sent = 'down';
  } else if (!problems.length && alarm) {
    // Önce haber, sonra sabiti kaldır: mesaj gidemezse bir sonraki turda yeniden denenir
    await send(`✅ piinti.com geri geldi (yaklaşık ${Math.max(1, Math.round((now() / 1000 - alarm.date) / 60))} dk sorunluydu)`);
    await tg('unpinChatMessage', { message_id: alarm.message_id });
    sent = 'up';
  } else if (test) {
    await send('🔔 Site alarmı deneme mesajı: kontrol artık sitenin kendi zamanlayıcısından, 10 dakikada bir yapılıyor.');
    sent = 'test';
  }
  return { state: problems.length ? 'down' : 'up', problems, sent };
}
