'use client';

/**
 * PriceHistoryChart — fiyat geçmişi grafiği.
 *
 *  - 30 / 90 gün seçici; başlıktaki gün sayısı her zaman gösterilen pencereyle aynıdır
 *  - Kalın çizgi: o gün geçerli mağaza fiyatlarının en düşüğü (çok mağazalı ürünlerde fark buradan görünür)
 *  - İnce çizgiler: en çok kaydı olan 4 mağaza (tek mağazalı üründe gösterilmez)
 *  - Fiyat bir sonraki kayda kadar geçerli sayılır, ama son kayıttan sonrası uydurulmaz:
 *    seri son gerçek kayıtta biter (veri hattı durduysa grafik bugüne uzamaz)
 *  - Pencerede gösterilecek veri yoksa bilgilendirici boş durum
 */

import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildDailySeries, type SeriesRow } from '@/lib/price-series';

export const WINDOW_OPTIONS = [30, 90] as const;
type WindowDays = (typeof WINDOW_OPTIONS)[number];

interface HistoryItem {
  price: number;
  recorded_at: string;
  vendors?: { name: string };
  vendor?: string; // ürün sayfası mağaza adını bu alanla gönderiyor
}

interface Props {
  historyData: HistoryItem[];
  productName?: string;
  /** Açılıştaki pencere (30 ya da 90 gün). Varsayılan: 90 */
  defaultWindowDays?: WindowDays;
}

// Mağaza çizgileri: birbirinden ayrışan, en düşük fiyat çizgisinin (teal) önüne geçmeyen tonlar
const STORE_COLORS = ['#6366f1', '#f59e0b', '#ec4899', '#64748b'];
const MIN_COLOR = '#14b8a6';
const DAY = 24 * 60 * 60 * 1000;

function trPrice(price: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(price));
}

function formatLabel(t: number): string {
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function formatFullDate(t: number): string {
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ payload: SeriesRow }>;
  stores: string[];
}

function CustomTooltip({ active, payload, stores }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-white border border-slate-100 shadow-xl rounded-2xl p-4 min-w-[180px]">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">{formatFullDate(row.t)}</p>
      {row.min !== null && (
        <p className="text-2xl font-black text-slate-900 tabular-nums">
          {trPrice(row.min)} <span className="text-base">₺</span>
        </p>
      )}
      {row.minStore && <p className="text-xs font-bold text-slate-500 mt-1">En düşük: {row.minStore}</p>}
      {stores.length > 1 && (
        <ul className="mt-2 space-y-0.5">
          {stores.map((s, i) =>
            typeof row[s] === 'number' ? (
              <li key={s} className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full" style={{ background: STORE_COLORS[i] }} />
                {s}: <span className="tabular-nums font-bold text-slate-700">{trPrice(row[s] as number)} ₺</span>
              </li>
            ) : null
          )}
        </ul>
      )}
    </div>
  );
}

function EmptyChart({ windowDays }: { windowDays: number }) {
  return (
    <div className="w-full h-48 mt-4 bg-slate-50 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 p-8">
      <TrendingUp className="w-10 h-10 mb-4 opacity-20" />
      <p className="text-sm font-bold px-4 text-center max-w-xs leading-relaxed uppercase tracking-widest opacity-40">
        Son {windowDays} günde grafik için yeterli fiyat kaydı yok. Fiyat değiştikçe bu grafik canlanacak.
      </p>
    </div>
  );
}

function WindowSelector({ value, onChange }: { value: WindowDays; onChange: (v: WindowDays) => void }) {
  return (
    <div role="radiogroup" aria-label="Grafik dönemi" className="inline-flex bg-indigo-50 border border-indigo-100 rounded-xl p-1 gap-1">
      {WINDOW_OPTIONS.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          onClick={() => onChange(d)}
          className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors ${
            value === d ? 'bg-primary text-white' : 'text-primary hover:bg-indigo-100'
          }`}
        >
          Son {d} Gün
        </button>
      ))}
    </div>
  );
}

export default function PriceHistoryChart({ historyData, productName, defaultWindowDays = 90 }: Props) {
  const [windowDays, setWindowDays] = useState<WindowDays>(defaultWindowDays);

  const { stores, rows } = useMemo(() => {
    const history = (historyData || []).map((h) => ({
      price: Number(h.price),
      recorded_at: h.recorded_at,
      vendor: h.vendors?.name || h.vendor || null,
    }));
    const times = history.map((h) => new Date(h.recorded_at).getTime()).filter(Number.isFinite);
    if (times.length === 0) return { stores: [] as string[], rows: [] as SeriesRow[] };
    const since = Date.now() - windowDays * DAY;
    const lastRecord = Math.max(...times);
    if (lastRecord < since) return { stores: [] as string[], rows: [] as SeriesRow[] };
    return buildDailySeries(history, { since, until: lastRecord });
  }, [historyData, windowDays]);

  const selector = (
    <div className="flex justify-end">
      <WindowSelector value={windowDays} onChange={setWindowDays} />
    </div>
  );

  if (rows.length < 2) {
    return (
      <>
        {selector}
        <EmptyChart windowDays={windowDays} />
      </>
    );
  }

  const showStores = stores.length > 1;
  const values = rows.flatMap((r) => [r.min, ...(showStores ? stores.map((s) => r[s]) : [])]).filter(
    (v): v is number => typeof v === 'number'
  );
  const minPrice = Math.min(...values);
  const maxPrice = Math.max(...values);
  const padding = Math.max((maxPrice - minPrice) * 0.15, minPrice * 0.05, 50);

  return (
    <>
      {selector}
      <div
        className="w-full h-72 mt-4"
        role="img"
        aria-label={`${productName || 'Ürün'} son ${windowDays} günlük fiyat değişim grafiği`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={MIN_COLOR} stopOpacity={0.25} />
                <stop offset="85%" stopColor={MIN_COLOR} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis
              dataKey="t"
              tickFormatter={formatLabel}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
              dy={10}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              domain={[Math.max(0, minPrice - padding), maxPrice + padding]}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
              tickFormatter={(v) => `${trPrice(v)} ₺`}
              dx={-8}
              width={80}
            />
            <Tooltip content={<CustomTooltip stores={showStores ? stores : []} />} />
            {showStores &&
              stores.map((s, i) => (
                <Line
                  key={s}
                  type="stepAfter"
                  dataKey={s}
                  stroke={STORE_COLORS[i]}
                  strokeWidth={1.25}
                  strokeOpacity={0.7}
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            <Area
              type="stepAfter"
              dataKey="min"
              stroke={MIN_COLOR}
              strokeWidth={2.5}
              fill="url(#priceAreaGrad)"
              dot={false}
              activeDot={{ r: 5, fill: '#0d9488', stroke: '#fff', strokeWidth: 2 }}
              animationDuration={800}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[11px] font-bold text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 h-1 rounded-full" style={{ background: MIN_COLOR }} /> En düşük fiyat
        </span>
        {showStores &&
          stores.map((s, i) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-0.5 rounded-full" style={{ background: STORE_COLORS[i] }} /> {s}
            </span>
          ))}
      </div>
    </>
  );
}
