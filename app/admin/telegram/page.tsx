'use client';

import { useEffect, useState } from 'react';

type Item = { title: string; store: string; price: number; avg30: number; drop_pct: number; history_days: number; link: string };
type Data = {
  autoSend: boolean;
  real: { count: number; items: Item[] };
  preview: { count: number; items: Item[] };
  posts: { posted_at: string; price: number; drop_pct: number; message_id: number; products: { title: string } | null }[];
};

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n) + ' TL';

function List({ items }: { items: Item[] }) {
  if (!items.length) return <p className="text-sm text-slate-500">Şu an kurallara uyan ürün yok.</p>;
  return (
    <ol className="space-y-2">
      {items.slice(0, 20).map((d, i) => (
        <li key={d.link} className="text-sm bg-white rounded-xl border border-slate-200 p-3">
          <span className="font-bold mr-2">{i + 1}.</span>
          <a href={d.link} target="_blank" rel="noreferrer" className="font-medium text-slate-900 hover:underline">{d.title}</a>
          <div className="text-slate-600 mt-1">
            {d.store} · <b>{tl(d.price)}</b> (30 gün ort. {tl(Math.round(d.avg30))}) · <b className="text-rose-600">%{d.drop_pct}</b> · {d.history_days} günlük geçmiş
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function TelegramAdminPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState('');

  const load = () => {
    setError('');
    fetch('/api/admin/telegram').then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setData(j);
    }).catch((e) => setError(String(e.message || e)));
  };
  useEffect(load, []);

  const sendTest = async () => {
    const first = data?.preview.items[0];
    if (!first || !confirm(`@piinti kanalına tek mesaj gönderilecek:\n\n${first.title}\n${tl(first.price)} (%${first.drop_pct})\n\nOnaylıyor musun?`)) return;
    setSending(true);
    setResult('');
    try {
      const r = await fetch('/api/admin/telegram', { method: 'POST' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setResult(j.sent?.length ? `Gönderildi: ${j.sent[0].title} (mesaj no ${j.sent[0].message_id}). Kanalı kontrol et.` : `Gönderilmedi: ${j.quota?.reason || 'uygun ürün yok'}`);
      load();
    } catch (e: any) {
      setResult(`Hata: ${e.message || e}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-black">Telegram indirim kanalı</h1>
        <p className="text-sm text-slate-600 mt-1">
          Otomatik gönderim: <b>{data ? (data.autoSend ? 'AÇIK' : 'KAPALI (deneme modu)') : '…'}</b>. Kurallar: lib/telegram/config.js
        </p>
      </div>
      {error && <p className="text-rose-600 text-sm">Hata: {error}</p>}

      <section className="space-y-3">
        <h2 className="font-bold">Gerçek kurallarla gönderilecekler ({data?.real.count ?? '…'})</h2>
        {data && <List items={data.real.items} />}
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">Önizleme: 14 gün kuralı olmadan ({data?.preview.count ?? '…'})</h2>
        <p className="text-sm text-slate-600">Deneme mesajı bu listenin 1 numarasını gönderir. Gece 00:00-08:00 arası gönderilmez.</p>
        <button onClick={sendTest} disabled={sending || !data?.preview.items.length}
          className="px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-bold disabled:opacity-50">
          {sending ? 'Gönderiliyor…' : 'Onaylıyorum: 1 deneme mesajı gönder'}
        </button>
        {result && <p className="text-sm font-medium">{result}</p>}
        {data && <List items={data.preview.items} />}
      </section>

      <section className="space-y-2">
        <h2 className="font-bold">Son paylaşımlar</h2>
        {data?.posts.length ? data.posts.map((p) => (
          <div key={p.message_id} className="text-sm">{new Date(p.posted_at).toLocaleString('tr-TR')} · {p.products?.title} · {tl(p.price)} · %{p.drop_pct}</div>
        )) : <p className="text-sm text-slate-500">Henüz paylaşım yok.</p>}
      </section>
    </div>
  );
}
