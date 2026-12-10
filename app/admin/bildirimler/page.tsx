'use client';

import { useEffect, useState } from 'react';

type Report = {
  id: number; reason: string; shown_price: number | null; note: string | null; status: string; created_at: string;
  products: { id: string; title: string; slug: string | null; best_price: number | null } | null;
  vendors: { name: string } | null;
};

const REASON: Record<string, string> = {
  price: 'Fiyat farklı', wrong_product: 'Farklı ürün (yanlış eşleşme)', out_of_stock: 'Stokta yok',
  broken_link: 'Link açılmıyor', other: 'Diğer',
};
const TABS = [{ key: 'open', label: 'Açık' }, { key: 'resolved', label: 'Çözüldü' }, { key: 'rejected', label: 'Reddedildi' }];
const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n) + ' TL';

export default function PriceReportsAdmin() {
  const [tab, setTab] = useState('open');
  const [items, setItems] = useState<Report[] | null>(null);
  const [error, setError] = useState('');

  const load = (status = tab) => {
    setItems(null);
    setError('');
    fetch(`/api/admin/price-reports?status=${status}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setItems(j.items);
    }).catch((e) => setError(String(e.message || e)));
  };
  useEffect(() => load(tab), [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = async (id: number, status: string) => {
    const r = await fetch('/api/admin/price-reports', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }),
    });
    if (r.ok) setItems((list) => (list || []).filter((x) => x.id !== id));
    else setError('Güncellenemedi.');
  };

  return (
    <div className="p-8 max-w-5xl">
      <h1 className="text-2xl font-black text-slate-900">Fiyat bildirimleri</h1>
      <p className="text-sm text-slate-600 mt-1">Ziyaretçilerin ürün sayfasındaki &quot;Yanlış fiyat bildir&quot; düğmesiyle gönderdikleri.</p>
      <div className="flex gap-2 mt-5">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${tab === t.key ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
            {t.label}
          </button>
        ))}
      </div>
      {error && <p className="mt-4 text-rose-700">{error}</p>}
      {!items && !error && <p className="mt-4 text-slate-500">Yükleniyor…</p>}
      {items && items.length === 0 && <p className="mt-4 text-slate-500">Bu listede bildirim yok.</p>}
      <ul className="mt-4 space-y-3">
        {(items || []).map((r) => (
          <li key={r.id} className="bg-white border border-slate-200 rounded-xl p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                {r.products?.slug
                  ? <a href={`/urunler/${r.products.slug}`} target="_blank" rel="noreferrer" className="font-semibold text-slate-900 hover:underline">{r.products.title}</a>
                  : <span className="font-semibold text-slate-900">{r.products?.title || 'Ürün silinmiş'}</span>}
                <div className="text-slate-600 mt-1">
                  <b>{REASON[r.reason] || r.reason}</b>
                  {r.vendors?.name && <> · {r.vendors.name}</>}
                  {r.shown_price != null && <> · bizde görünen {tl(Number(r.shown_price))}</>}
                  {' · '}{new Date(r.created_at).toLocaleString('tr-TR')}
                </div>
                {r.note && <p className="mt-2 text-slate-800 bg-slate-50 rounded-lg px-3 py-2">“{r.note}”</p>}
              </div>
              <div className="flex gap-2 shrink-0">
                {r.status !== 'resolved' && <button onClick={() => setStatus(r.id, 'resolved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Çözüldü</button>}
                {r.status !== 'rejected' && <button onClick={() => setStatus(r.id, 'rejected')} className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-semibold">Reddet</button>}
                {r.status !== 'open' && <button onClick={() => setStatus(r.id, 'open')} className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700">Yeniden aç</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
