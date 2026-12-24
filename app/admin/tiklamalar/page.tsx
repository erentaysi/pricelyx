'use client';

import { useEffect, useState } from 'react';
import type { ClickSummary } from '@/lib/click-stats';

const PERIODS = [{ days: 7, label: 'Son 7 gün' }, { days: 30, label: 'Son 30 gün' }, { days: 90, label: 'Son 90 gün' }];
const n = (x: number) => x.toLocaleString('tr-TR');
const pct = (part: number, all: number) => (all ? `%${Math.round((part / all) * 100)}` : '–');
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

export default function ClicksAdminPage() {
  const [days, setDays] = useState(30);
  const [withMine, setWithMine] = useState(false);
  const [data, setData] = useState<ClickSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true; // hızlı sekme değişiminde eski cevap yenisinin üstüne yazmasın
    setData(null);
    setError('');
    fetch(`/api/admin/clicks?gun=${days}${withMine ? '&ben=1' : ''}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      if (current) setData(j);
    }).catch((e) => { if (current) setError(String(e.message || e)); });
    return () => { current = false; };
  }, [days, withMine]);

  const max = Math.max(1, ...(data?.daily.map((d) => d.clicks) || []));

  return (
    <div className="p-8 max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Mağaza tıklamaları</h1>
        <p className="text-sm text-slate-600 mt-1">
          Ürün ve mağaza sayfalarından mağazaya gidenler. Öncesinde botlar da sayıldığı için 14 Aralık 2026&apos;dan başlar. Broşür ve kampanya linkleri dahil değil.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <button key={p.days} onClick={() => setDays(p.days)} aria-pressed={days === p.days}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${days === p.days ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            {p.label}
          </button>
        ))}
        <label className="flex items-center gap-2 text-sm text-slate-700 ml-2">
          <input type="checkbox" checked={withMine} onChange={(e) => setWithMine(e.target.checked)} />
          Bu tarayıcıdan yaptığım tıklamaları da say
        </label>
      </div>

      {error && <p className="text-rose-700 text-sm">Hata: {error}</p>}
      {!data && !error && <p className="text-slate-500 text-sm">Yükleniyor…</p>}

      {data && (
        <>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['Tıklama', n(data.total)],
              ['Günde ortalama', (data.total / Math.max(1, data.daily.length)).toLocaleString('tr-TR', { maximumFractionDigits: 1 })],
              ['Ziyaretçi', n(data.visitors)],
              ['Ortaklık linkinden', `${n(data.affiliate)} (${pct(data.affiliate, data.total)})`],
            ].map(([label, value]) => (
              <div key={label} className="bg-white border border-slate-200 rounded-xl p-4">
                <dt className="text-sm text-slate-600">{label}</dt>
                <dd className="text-2xl font-black text-slate-900 mt-1">{value}</dd>
              </div>
            ))}
          </dl>
          {data.ownClicks > 0 && <p className="text-sm text-slate-600">Bu tarayıcıdan yapılan {n(data.ownClicks)} tıklama sayılmadı.</p>}

          <section>
            <h2 className="font-bold text-slate-900 mb-2">Gün gün</h2>
            <ol className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 max-h-80 overflow-y-auto">
              {[...data.daily].reverse().map((d) => (
                <li key={d.day} className="flex items-center gap-3 text-sm">
                  <span className="w-16 shrink-0 text-slate-600">{dayLabel(d.day)}</span>
                  <span className="flex-1 h-4 bg-slate-100 rounded overflow-hidden">
                    <span className="block h-full bg-primary" style={{ width: `${(d.clicks / max) * 100}%` }} />
                  </span>
                  <span className="w-10 text-right font-semibold tabular-nums">{n(d.clicks)}</span>
                </li>
              ))}
            </ol>
          </section>

          {data.total === 0 ? <p className="text-slate-500 text-sm">Bu dönemde tıklama yok.</p> : (
            <>
              <section>
                <h2 className="font-bold text-slate-900 mb-2">Mağazalar ({data.stores.length})</h2>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left font-semibold px-4 py-3">Mağaza</th>
                        <th className="text-right font-semibold px-4 py-3">Tıklama</th>
                        <th className="text-right font-semibold px-4 py-3">Pay</th>
                        <th className="text-right font-semibold px-4 py-3">Ziyaretçi</th>
                        <th className="text-right font-semibold px-4 py-3">Ortaklık linkinden</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {data.stores.map((s, i) => (
                        <tr key={`${s.name}-${i}`} className="border-b border-slate-100 last:border-0">
                          <td className="px-4 py-2.5 font-medium text-slate-900">{s.name}</td>
                          <td className="px-4 py-2.5 text-right font-bold">{n(s.clicks)}</td>
                          <td className="px-4 py-2.5 text-right">{pct(s.clicks, data.total)}</td>
                          <td className="px-4 py-2.5 text-right">{n(s.visitors)}</td>
                          <td className="px-4 py-2.5 text-right">{s.affiliate ? n(s.affiliate) : <span className="text-slate-500">yok</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <h2 className="font-bold text-slate-900 mb-2">En çok tıklanan 10 ürün</h2>
                <ol className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {data.products.map((p, i) => (
                    <li key={`${p.slug}-${i}`} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                      {p.slug
                        ? <a href={`/urunler/${p.slug}`} target="_blank" rel="noreferrer" className="min-w-0 truncate font-medium text-slate-900 hover:underline">{p.title}</a>
                        : <span className="min-w-0 truncate text-slate-700">{p.title}</span>}
                      <span className="shrink-0 font-bold tabular-nums">{n(p.clicks)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
