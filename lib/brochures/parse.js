// Market broşürleri: marketin kendi broşür listesindeki ad, tarih ve link. Broşür resmi alınmaz, kopyalanmaz.
const MONTHS = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const DAY = 86_400_000;
const TR = 3 * 3_600_000;
const KEEP_DAYS = 7; // bitişi yazmayan broşür başladığı günden sonra en çok bu kadar gösterilir

const decode = (s) => s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** Türkiye'de bugünün günü (UTC gece yarısı olarak) */
const today = (now) => Math.floor((now.getTime() + TR) / DAY) * DAY;

/** "22 Aralık Salı", "01-31 Aralık", "29 Kasım-28 Aralık", "16 Aralık 2026 - 5 Ocak 2027" → başlangıç/bitiş. Yıl yazmıyorsa bugüne en yakın yıl. */
function parsePeriod(text, now) {
  const m = String(text).toLocaleLowerCase('tr').match(/(\d{1,2})(?:\s+(\p{L}+))?(?:\s+(\d{4}))?(?:\s*[-–]\s*(\d{1,2})\s+(\p{L}+)(?:\s+(\d{4}))?)?/u);
  if (!m) return null;
  const range = Boolean(m[4]);
  const endMonth = MONTHS.indexOf(m[5] || '');
  const month = m[2] ? MONTHS.indexOf(m[2]) : endMonth;
  if (month < 0 || (range && endMonth < 0)) return null;
  const t = today(now);
  const y = new Date(t).getUTCFullYear();
  const near = (mo, d) => [y - 1, y, y + 1].map((yy) => Date.UTC(yy, mo, d)).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
  const start = m[3] ? Date.UTC(Number(m[3]), month, Number(m[1])) : near(month, Number(m[1]));
  if (!range) return { start, end: null };
  let end = Date.UTC(m[6] ? Number(m[6]) : new Date(start).getUTCFullYear(), endMonth, Number(m[4]));
  if (end < start) end = Date.UTC(new Date(start).getUTCFullYear() + 1, endMonth, Number(m[4]));
  return { start, end };
}

/** Süresi geçenler çıkar. Sıra: geçerli olanlar (en yeni başlayan üstte), sonra yakında başlayacaklar. Tarihi okunamayan broşür gösterilmez. */
function currentBrochures(list, now) {
  const t = today(now);
  const seen = new Set();
  return list.map((b) => ({ ...b, period: parsePeriod(b.date, now) }))
    .filter((b) => b.period && (b.period.end ?? b.period.start + (KEEP_DAYS - 1) * DAY) >= t && !seen.has(b.url) && seen.add(b.url))
    .map(({ period, ...b }) => ({ b: { ...b, upcoming: period.start > t }, start: period.start }))
    .sort((x, y) => Number(x.b.upcoming) - Number(y.b.upcoming) || (x.b.upcoming ? x.start - y.start : y.start - x.start))
    .map(({ b }) => b);
}

/** BİM afiş menüsü: sütun başlıkları (Aktüel, İndirim, Eve Teslim) broşürün türüdür. */
function parseBim(html, now = new Date()) {
  const table = html.match(/class="subMenu afis"[^>]*>\s*(<table[\s\S]*?<\/table>)/)?.[1] || '';
  const kinds = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => decode(m[1]));
  const out = [];
  for (const row of table.split(/<tr[^>]*>/).slice(1)) {
    [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].forEach((cell, i) => {
      const a = cell[1].match(/<a href="(\/Categories\/680\/afisler\.aspx\?[^"]*Bim_AfisKey=\d+)"[^>]*>([\s\S]*?)<\/a>/);
      if (a) out.push({ title: kinds[i] || 'Afiş', date: decode(a[2]), url: `https://www.bim.com.tr${decode(a[1])}` });
    });
  }
  return currentBrochures(out, now);
}

/** ŞOK "Haftanın Fırsatları": her kart bir PDF broşür. */
function parseSok(html, now = new Date()) {
  const out = [];
  for (const m of html.matchAll(/<a href="(\/uploads\/pdf\/[^"]+\.pdf)"[^>]*aktual-card[\s\S]*?<\/a>/g)) {
    const title = m[0].match(/aktual-card-title[^>]*>([\s\S]*?)<\/h3>/)?.[1];
    const date = m[0].match(/aktual-card-date[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if (title && date) out.push({ title: decode(title), date: decode(date), url: `https://kurumsal.sokmarket.com.tr${m[1]}` });
  }
  return currentBrochures(out, now);
}

module.exports = { parseBim, parseSok, parsePeriod };
