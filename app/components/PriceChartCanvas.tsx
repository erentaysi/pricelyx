'use client';

// Fiyat geçmişi grafiğinin çizimi. Ayrı dosya: recharts yalnız grafik ekrana yaklaşınca iner (bkz. PriceHistoryChart).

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
import type { SeriesRow } from '@/lib/price-series';
import { MIN_COLOR, STORE_COLORS } from './price-chart-colors';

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
    <div className="bg-white border border-slate-200 shadow-md rounded-lg p-3 min-w-[180px]">
      <p className="text-xs font-medium text-slate-500 mb-1.5">{formatFullDate(row.t)}</p>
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

/** stores: ayrı çizgisi çizilecek mağazalar (tek mağazalı üründe boş). */
export default function PriceChartCanvas({ rows, stores, domain }: { rows: SeriesRow[]; stores: string[]; domain: [number, number] }) {
  return (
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
          domain={domain}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
          tickFormatter={(v) => `${trPrice(v)} ₺`}
          dx={-8}
          width={80}
        />
        <Tooltip content={<CustomTooltip stores={stores} />} />
        {stores.map((s, i) => (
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
  );
}
