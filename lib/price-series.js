// Fiyat geçmişini grafik için günlük seriye çevirir.
// price_history yalnızca fiyat değişince (ya da 7 günde bir) yazılır; bu yüzden her mağazanın fiyatı bir sonraki
// kayda kadar geçerli sayılır (ileri taşınır). Günün en düşük fiyatı = o gün geçerli olan mağaza fiyatlarının en küçüğü.
// Fiyat yazıcısı değişmeyen fiyatı da 7 günde bir yeniden kaydeder (HEARTBEAT_DAYS); bu yüzden son kaydı
// maxCarryDays'ten (varsayılan 8) eski olan mağaza o gün için "güncel değil" sayılır ve hesaba girmez.
// Çalıştır: npm run test:series

const DAY = 24 * 60 * 60 * 1000;

function dayKey(d) {
  const x = new Date(d);
  return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
}

/**
 * @param {Array<{price:number, recorded_at:string, vendor?:string|null}>} history
 * @param {{ since?: number, until?: number, maxStores?: number, maxCarryDays?: number }} [opts]
 * @returns {{ stores: string[], rows: Array<{ t:number, min:number|null, minStore:string|null, [store:string]: any }> }}
 */
function buildDailySeries(history, opts = {}) {
  const maxStores = opts.maxStores ?? 4;
  const maxCarry = (opts.maxCarryDays ?? 8) * DAY;
  const points = (history || [])
    .filter((h) => h && Number(h.price) > 0 && h.recorded_at)
    .map((h) => ({ t: new Date(h.recorded_at).getTime(), price: Number(h.price), store: h.vendor || 'Mağaza' }))
    .filter((p) => Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);
  if (points.length === 0) return { stores: [], rows: [] };

  const start = dayKey(opts.since ?? points[0].t);
  const end = dayKey(opts.until ?? Date.now());

  // Pencerede görünen mağazalardan en çok kaydı olanlar ayrı çizgi olur; en düşük fiyat hesabına hepsi girer.
  const counts = new Map();
  for (const p of points) if (p.t >= start - maxCarry && dayKey(p.t) <= end) counts.set(p.store, (counts.get(p.store) || 0) + 1);
  const stores = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxStores).map(([s]) => s);
  const current = new Map(); // mağaza -> { price, day } o güne kadarki son kayıt
  let i = 0;
  // Pencere başından önceki son kayıtlar başlangıç değeri olur
  for (; i < points.length && dayKey(points[i].t) < start; i++) current.set(points[i].store, { price: points[i].price, day: dayKey(points[i].t) });

  const rows = [];
  for (let d = start; d <= end; d += DAY) {
    for (; i < points.length && dayKey(points[i].t) <= d; i++) current.set(points[i].store, { price: points[i].price, day: dayKey(points[i].t) });
    const live = new Map();
    for (const [s, c] of current) if (d - c.day <= maxCarry) live.set(s, c.price);
    if (live.size === 0) continue;
    let min = null, minStore = null;
    for (const [s, v] of live) if (min === null || v < min) { min = v; minStore = s; }
    const row = { t: d, min, minStore };
    for (const s of stores) row[s] = live.has(s) ? live.get(s) : null;
    rows.push(row);
  }
  return { stores, rows };
}

module.exports = { buildDailySeries, dayKey };
