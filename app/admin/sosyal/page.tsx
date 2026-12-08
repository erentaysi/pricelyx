'use client';

import { useEffect, useState } from 'react';

type Post = { id: string; post_date: string; kind: string; title: string; video_url: string | null; caption: string };

/** Telefonda paylaşım menüsünü açar (Instagram seçilebilir); olmazsa videoyu indirir. */
function ManualShare({ post }: { post: Post }) {
  const [note, setNote] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(post.caption);
      setNote('Açıklama kopyalandı.');
    } catch {
      setNote('Kopyalanamadı, metni elle seç.');
    }
  };
  const download = async () => {
    setNote('Video hazırlanıyor…');
    try {
      const blob = await (await fetch(post.video_url!)).blob();
      const file = new File([blob], `piinti-${post.post_date}.mp4`, { type: 'video/mp4' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        setNote('');
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
      setNote('Video indirildi.');
    } catch (e: any) {
      if (e?.name === 'AbortError') return setNote('');
      window.open(post.video_url!, '_blank');
      setNote('Video yeni sekmede açıldı, oradan kaydet.');
    }
  };
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        <button onClick={download} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">Videoyu indir</button>
        <button onClick={copy} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold">Açıklamayı kopyala</button>
      </div>
      {note && <p className="mt-1 text-xs text-slate-600">{note}</p>}
    </div>
  );
}
type IgPost = { post_date: string; video_url: string | null; ig_container_id: string | null; ig_media_id: string | null; ig_error: string | null; telegram_message_id: number | null };
type Ig = { account: { username: string; expires_at: string } | null; posts: IgPost[] };

function igState(p: IgPost) {
  if (!p.video_url) return 'video yok';
  if (p.ig_media_id) return 'Instagram: paylaşıldı';
  if (p.ig_error) return `Instagram hatası: ${p.ig_error}`;
  if (p.ig_container_id) return 'Instagram: işleniyor';
  return 'Instagram: sırada';
}

function InstagramBox() {
  const [ig, setIg] = useState<Ig | null>(null);
  const [token, setToken] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => {
    fetch('/api/admin/instagram').then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setIg(j);
    }).catch((e) => setMsg(`Hata: ${e.message || e}`));
  };
  useEffect(load, []);
  const save = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await fetch('/api/admin/instagram', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setToken('');
      setMsg(`Bağlandı: @${j.username}`);
      load();
    } catch (e: any) {
      setMsg(`Hata: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-10 bg-white rounded-xl border border-slate-200 p-4">
      <h2 className="font-bold mb-1">Instagram otomatik paylaşım</h2>
      <p className="text-sm text-slate-600 mb-3">
        {ig?.account
          ? <>Bağlı hesap: <b>@{ig.account.username}</b> · anahtar {new Date(ig.account.expires_at).toLocaleDateString('tr-TR')} tarihine kadar geçerli (kendiliğinden yenilenir).</>
          : 'Bağlı hesap yok. Meta panelinde üretilen anahtarı buraya yapıştır.'}
      </p>
      <textarea value={token} onChange={(e) => setToken(e.target.value)} rows={3} autoComplete="off" spellCheck={false}
        placeholder="Instagram erişim anahtarı" className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2" />
      <button onClick={save} disabled={busy || token.trim().length < 50}
        className="mt-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-bold disabled:opacity-40">
        {busy ? 'Kontrol ediliyor…' : ig?.account ? 'Anahtarı değiştir' : 'Bağla'}
      </button>
      {msg && <p className="mt-2 text-sm font-medium">{msg}</p>}
      {ig?.posts?.length ? (
        <ul className="mt-4 text-xs text-slate-600 space-y-1">
          {ig.posts.map((p) => (
            <li key={p.post_date}>{p.post_date} · {igState(p)} · Telegram: {p.telegram_message_id ? 'gönderildi' : '-'}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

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
            {p.video_url && <ManualShare post={p} />}
          </li>
        ))}
      </ul>
      <InstagramBox />
    </div>
  );
}
