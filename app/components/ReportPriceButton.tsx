'use client';

import { useState, FormEvent } from 'react';
import { Flag } from 'lucide-react';

/** price null: sitede fiyatı gösterilmeyen mağaza (ör. 24 saatten eski Amazon fiyatı); burada da gösterilmez. */
type Offer = { vendorId: number | null; name: string; price: number | null };

const REASONS: { value: string; label: string }[] = [
  { value: 'price', label: 'Mağazadaki fiyat farklı' },
  { value: 'wrong_product', label: 'Bu mağazadaki ürün farklı bir ürün' },
  { value: 'out_of_stock', label: 'Ürün stokta yok' },
  { value: 'broken_link', label: 'Mağaza linki açılmıyor' },
  { value: 'other', label: 'Başka bir sorun' },
];

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n) + ' TL';

/** Ürün sayfası: "Yanlış fiyat bildir". Kişisel bilgi istemez; bildirim admin panelinde görünür. */
export default function ReportPriceButton({ productId, offers }: { productId: string; offers: Offer[] }) {
  const [open, setOpen] = useState(false);
  const [vendor, setVendor] = useState(offers[0]?.vendorId ? String(offers[0].vendorId) : '');
  const [reason, setReason] = useState('price');
  const [note, setNote] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    const offer = offers.find((o) => String(o.vendorId) === vendor);
    try {
      const r = await fetch('/api/price-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, vendorId: offer?.vendorId ?? null, shownPrice: offer?.price ?? null, reason, note, website }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Bildirim gönderilemedi.');
      setState('done');
    } catch (err: any) {
      setState('error');
      setMessage(err.message || 'Bildirim gönderilemedi.');
    }
  };

  if (state === 'done') {
    return <p className="text-sm text-emerald-700" role="status">Teşekkürler, bildirimin bize ulaştı. Kontrol edip düzelteceğiz.</p>;
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 underline-offset-2 hover:underline cursor-pointer">
        <Flag className="w-3.5 h-3.5" aria-hidden="true" /> Yanlış bir fiyat mı gördün? Bildir
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-sm">
      <p className="font-semibold text-slate-900">Yanlış fiyatı bildir</p>
      {offers.length > 0 && (
        <label className="block">
          <span className="block text-slate-600 mb-1">Hangi mağaza?</span>
          <select value={vendor} onChange={(e) => setVendor(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
            {offers.map((o) => (
              <option key={`${o.vendorId}-${o.name}`} value={String(o.vendorId ?? '')}>{o.price != null ? `${o.name} · ${tl(o.price)}` : o.name}</option>
            ))}
            <option value="">Genel (mağaza seçmeden)</option>
          </select>
        </label>
      )}
      <fieldset>
        <legend className="text-slate-600 mb-1">Sorun ne?</legend>
        <div className="space-y-1">
          {REASONS.map((r) => (
            <label key={r.value} className="flex items-center gap-2 cursor-pointer">
              <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="block text-slate-600 mb-1">Not (isteğe bağlı)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2}
          placeholder="Örn. mağazada 1.299 TL yazıyor"
          className="w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      {/* Botlar için gizli alan: insanlar görmez, doldurmaz */}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state === 'error' && <p className="text-rose-700" role="alert">{message}</p>}
      <div className="flex items-center gap-2">
        <button type="submit" disabled={state === 'sending'} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-dark disabled:opacity-60 cursor-pointer">
          {state === 'sending' ? 'Gönderiliyor…' : 'Bildir'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100 cursor-pointer">Vazgeç</button>
      </div>
      <p className="text-xs text-slate-500">Adın ya da e-postan istenmez. Bildirimi biz inceleriz.</p>
    </form>
  );
}
