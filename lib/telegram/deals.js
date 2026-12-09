// Telegram indirim kanalı: adayları seçer, mesajı hazırlar, gönderir ve kaydeder.
// Hem /api/cron/telegram-deals hem de yerel test betiği (scripts/telegram/deals.mjs) bunu kullanır.
const C = require('./config');

const tl = (n) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const httpsImage = (u) => (!u ? null : u.startsWith('//') ? `https:${u}` : u.replace(/^http:\/\//, 'https://'));

function productLink(slug) {
  return `${C.SITE_URL}/urunler/${encodeURIComponent(slug)}?${C.UTM}`;
}

function caption(d) {
  return [
    `🔥 ${esc(d.title)}`,
    `💰 ${tl(d.price)} TL  (30 gün ort.: ${tl(Math.round(Number(d.avg30)))} TL)`,
    `📉 %${d.drop_pct} daha ucuz`,
    `🏪 ${esc(d.store)}`,
    `👉 Fiyat geçmişini gör: ${productLink(d.slug)}`,
  ].join('\n');
}

/** İstanbul saatine göre saat (0-23) ve günün başlangıcı (UTC ISO). */
function istanbulNow(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  // Türkiye yıl boyu UTC+3
  const dayStart = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00+03:00`).toISOString();
  return { hour: Number(parts.hour), dayStart };
}

async function candidates(supabase, { limit = C.MAX_PER_DAY, minHistoryDays = C.MIN_HISTORY_DAYS } = {}) {
  const call = () => supabase.rpc('telegram_deal_candidates', {
    p_min_drop_pct: C.MIN_DROP_PCT, p_max_drop_pct: C.MAX_DROP_PCT, p_min_history_days: minHistoryDays,
    p_fresh_hours: C.FRESH_HOURS, p_min_price: C.MIN_PRICE, p_cooldown_days: C.COOLDOWN_DAYS, p_limit: limit,
  });
  // Soğuk önbellekte ilk çağrı zaman aşımına düşebiliyor (57014); ikinci çağrı ısınmış önbellekle hızlıdır.
  let { data, error } = await call();
  if (error && error.code === '57014') ({ data, error } = await call());
  if (error) throw new Error(`telegram_deal_candidates: ${error.message}`);
  return data || [];
}

async function tg(token, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description || res.status}`);
  return json.result;
}

/** Fotoğraflı gönderir; fotoğraf açılmazsa yalnız metin. Dönen: message_id. */
async function sendDeal(token, d) {
  const text = caption(d);
  const photo = httpsImage(d.image_url);
  if (photo) {
    try {
      return (await tg(token, 'sendPhoto', { chat_id: C.CHANNEL, photo, caption: text, parse_mode: 'HTML' })).message_id;
    } catch {
      // mağaza görseli Telegram'a açılmadı: metinle devam
    }
  }
  return (await tg(token, 'sendMessage', { chat_id: C.CHANNEL, text, parse_mode: 'HTML' })).message_id;
}

/** Bu çalıştırmada kaç mesaj gönderilebilir (sessiz saat, saatlik ve günlük sınır). */
async function quota(supabase, now = new Date()) {
  const { hour, dayStart } = istanbulNow(now);
  if (hour >= C.QUIET_START_HOUR && hour < C.QUIET_END_HOUR) return { allowed: 0, reason: 'gece sessiz saat' };
  const hourAgo = new Date(now.getTime() - 3600_000).toISOString();
  const count = async (since) => {
    const { count: n, error } = await supabase.from('telegram_posts').select('id', { count: 'exact', head: true }).gte('posted_at', since);
    if (error) throw new Error(`telegram_posts: ${error.message}`);
    return n || 0;
  };
  const [lastHour, today] = await Promise.all([count(hourAgo), count(dayStart)]);
  const allowed = Math.max(0, Math.min(C.MAX_PER_HOUR - lastHour, C.MAX_PER_DAY - today));
  return { allowed, lastHour, today, reason: allowed ? null : 'saatlik/günlük sınır doldu' };
}

/**
 * Bir tur. send=false: yalnız listeler (deneme modu). preview=true: 14 gün kuralı olmadan (yalnız listeleme için).
 * max: elle denemede gönderilecek en fazla mesaj (ör. 1).
 * @param {any} supabase
 * allowPreviewSend: yalnız admin panelindeki tek deneme mesajı için (14 gün kuralı olmadan, en fazla 1 mesaj).
 * @param {{ send?: boolean, preview?: boolean, token?: string | null, max?: number, allowPreviewSend?: boolean }} [opts]
 */
async function runDeals(supabase, { send = false, preview = false, token = null, max = Infinity, allowPreviewSend = false } = {}) {
  if (allowPreviewSend) max = Math.min(max, 1);
  if (preview && send && !allowPreviewSend) throw new Error('Önizleme (14 gün kuralı olmadan) yalnızca listelemek içindir.');
  const list = await candidates(supabase, { limit: send ? C.MAX_PER_DAY : 200, minHistoryDays: preview ? 0 : C.MIN_HISTORY_DAYS });
  const view = (d) => ({ title: d.title, store: d.store, price: Number(d.price), avg30: Number(d.avg30), drop_pct: d.drop_pct, history_days: d.history_days, link: productLink(d.slug) });
  if (!send) return { mode: preview ? 'önizleme (14 gün kuralı yok)' : 'deneme', count: list.length, items: list.map(view) };

  if (!token) throw new Error('TELEGRAM_BOT_TOKEN tanımlı değil.');
  const q = await quota(supabase);
  const n = Math.min(q.allowed, max, list.length);
  const sent = [];
  for (const d of list.slice(0, n)) {
    const messageId = await sendDeal(token, d);
    const { error } = await supabase.from('telegram_posts').insert({
      product_id: d.product_id, vendor_id: d.vendor_id, price: d.price, avg30: d.avg30, drop_pct: d.drop_pct, message_id: messageId,
    });
    if (error) throw new Error(`telegram_posts kaydı: ${error.message} (mesaj gönderildi: ${messageId})`);
    sent.push({ ...view(d), message_id: messageId });
  }
  return { mode: preview ? 'deneme mesajı' : 'gönderim', candidates: list.length, quota: q, sent };
}

/** Günün Reels videosu için Telegram açıklaması (düz metin; Telegram video açıklaması en fazla 1024 karakter). */
function reelCaption(post) {
  const link = `${C.SITE_URL}/?${C.UTM}`;
  const body = String(post.reel_caption || post.title || '')
    .split('\n').filter((l) => !l.trim().startsWith('#')).join('\n').trim(); // hashtag satırı Telegram'da gereksiz
  const tail = `\n\n👉 Tüm mağazaların fiyatları: ${link}`;
  return (body.length + tail.length > 1024 ? body.slice(0, 1020 - tail.length) + '…' : body) + tail;
}

/**
 * Günün Reels videosu hazırsa (social_posts.video_url) kanala bir kez gönderir; telegram_message_id ile işaretler.
 * Sessiz saatte beklenir. Dönen: { sent, reason }.
 * @param {any} supabase
 * @param {string | null} token
 */
async function sendDailyReel(supabase, token, now = new Date()) {
  const { hour } = istanbulNow(now);
  if (hour >= C.QUIET_START_HOUR && hour < C.QUIET_END_HOUR) return { sent: false, reason: 'gece sessiz saat' };
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(now);
  const { data: post, error } = await supabase.from('social_posts')
    .select('id, title, video_url, reel_caption, telegram_message_id')
    .eq('post_date', today).not('video_url', 'is', null).is('telegram_message_id', null).maybeSingle();
  if (error) throw new Error(`social_posts: ${error.message}`);
  if (!post) return { sent: false, reason: 'bugün gönderilecek video yok' };
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN tanımlı değil.');
  const messageId = (await tg(token, 'sendVideo', {
    chat_id: C.CHANNEL, video: post.video_url, caption: reelCaption(post), supports_streaming: true,
  })).message_id;
  const { error: upErr } = await supabase.from('social_posts').update({ telegram_message_id: messageId }).eq('id', post.id);
  if (upErr) throw new Error(`social_posts işareti: ${upErr.message} (video gönderildi: ${messageId})`);
  return { sent: true, message_id: messageId, title: post.title };
}

module.exports = { runDeals, caption, productLink, istanbulNow, quota, candidates, sendDailyReel, reelCaption };
