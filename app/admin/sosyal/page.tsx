'use client';

import { useEffect, useState } from 'react';

type Post = { id: string; post_date: string; kind: string; title: string; video_url: string | null };

export default function SocialAdminPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [today, setToday] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () => {
    fetch('/api/admin/social').then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setPosts(j.posts);
      setToday(j.today);
    }).catch((e) => setMsg(`Hata: ${e.message || e}`));
  };
  useEffect(load, []);

  const generate = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await fetch('/api/admin/social', { method: 'POST' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setMsg(j.created ? 'Bugünün gönderisi üretildi.' : j.id ? 'Bugünün gönderisi zaten var.' : `Üretilmedi: ${j.reason || 'bilinmiyor'}`);
      load();
    } catch (e: any) {
      setMsg(`Hata: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const hasToday = posts.some((p) => p.post_date === today);

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-black mb-1">Sosyal medya gönderileri</h1>
      <p className="text-sm text-slate-600 mb-6">Gönderi her sabah otomatik üretilir. Üretilmediyse buradan elle üret.</p>
      <button onClick={generate} disabled={busy || hasToday}
        className="w-full sm:w-auto px-5 py-3 rounded-xl bg-sky-600 text-white font-bold disabled:opacity-50">
        {busy ? 'Üretiliyor…' : hasToday ? 'Bugünün gönderisi hazır' : 'Bugünün gönderisini üret'}
      </button>
      {msg && <p className="mt-3 text-sm font-medium">{msg}</p>}
      <h2 className="font-bold mt-8 mb-3">Son gönderiler</h2>
      <ul className="space-y-2">
        {posts.map((p) => (
          <li key={p.id} className="text-sm bg-white rounded-xl border border-slate-200 p-3">
            <a href={`/sosyal/${p.id}`} target="_blank" rel="noreferrer" className="font-medium hover:underline">{p.title}</a>
            <div className="text-slate-600 mt-1">{p.post_date} · {p.kind} · {p.video_url ? 'video hazır' : 'video yok'}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
