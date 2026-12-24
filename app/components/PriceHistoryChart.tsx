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

import dynamic from 'next/dynamic';
import { TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDailySeries, type SeriesRow } from '@/lib/price-series';
import { MIN_COLOR, STORE_COLORS } from './price-chart-colors';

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

// recharts sayfanın en büyük dosyası (sıkıştırılmış ~112 KB): yalnız grafik ekrana yaklaşınca iner. Yeri (h-72) baştan ayrılıdır.
const PriceChartCanvas = dynamic(() => import('./PriceChartCanvas'), { ssr: false });

const DAY = 24 * 60 * 60 * 1000;

function EmptyChart({ windowDays }: { windowDays: number }) {
  return (
    <div className="w-full h-40 mt-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center text-slate-500 p-6">
      <TrendingUp className="w-8 h-8 mb-3 text-slate-300" aria-hidden="true" />
      <p className="text-sm px-4 text-center max-w-sm leading-relaxed">
        Son {windowDays} günde grafik için yeterli fiyat kaydı yok. Fiyat değiştikçe bu grafik canlanacak.
      </p>
    </div>
  );
}

function WindowSelector({ value, onChange }: { value: WindowDays; onChange: (v: WindowDays) => void }) {
  return (
    <div role="radiogroup" aria-label="Grafik dönemi" className="inline-flex bg-slate-100 rounded-lg p-1 gap-1">
      {WINDOW_OPTIONS.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          onClick={() => onChange(d)}
          className={`px-3 min-h-[36px] rounded-md text-[13px] font-medium transition-colors ${
            value === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Son {d} gün
        </button>
      ))}
    </div>
  );
}

export default function PriceHistoryChart({ historyData, productName, defaultWindowDays = 90 }: Props) {
  const [windowDays, setWindowDays] = useState<WindowDays>(defaultWindowDays);
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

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

  const hasChart = rows.length >= 2;
  useEffect(() => {
    if (near || !boxRef.current) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((x) => x.isIntersecting)) setNear(true); }, { rootMargin: '200px' });
    io.observe(boxRef.current);
    return () => io.disconnect();
  }, [near, hasChart]);

  const selector = (
    <div className="flex justify-end">
      <WindowSelector value={windowDays} onChange={setWindowDays} />
    </div>
  );

  if (!hasChart) {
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
        ref={boxRef}
        className="w-full h-72 mt-4"
        role="img"
        aria-label={`${productName || 'Ürün'} son ${windowDays} günlük fiyat değişim grafiği`}
      >
        {near && <PriceChartCanvas rows={rows} stores={showStores ? stores : []} domain={[Math.max(0, minPrice - padding), maxPrice + padding]} />}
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
