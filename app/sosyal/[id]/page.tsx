import { createHash } from 'crypto';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { supabaseAdmin } from '@/lib/supabase';
import type { SocialPostRow } from '@/lib/social/build';
import CopyButton from './CopyButton';
import ShareButton from './ShareButton';

// Gönderi önizlemesi: slayt görselleri ve açıklama metni (paylaşmadan önce kontrol, elle paylaşım için indirme).
export const dynamic = 'force-dynamic';
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar
export const metadata: Metadata = { title: 'Sosyal gönderi önizleme', robots: { index: false, follow: false } };

export default async function SocialPreview({ params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/.test(params.id)) notFound();
  const { data: post } = await supabaseAdmin.from('social_posts').select('*').eq('id', params.id).maybeSingle<SocialPostRow>();
  if (!post) notFound();
  // Slayt görselleri değişmez diye kalıcı önbellekte; gönderi yeniden üretilirse adres değişsin diye içerik özeti eklenir.
  const v = createHash('sha1').update(JSON.stringify(post.slides) + ':webp-png').digest('hex').slice(0, 8);
  const img = (i: number) => `/api/social/${post.id}/${i + 1}.png?v=${v}`;
  return (
    <main className="min-h-screen bg-slate-50 pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4">
        <h1 className="text-2xl md:text-3xl font-black text-slate-900">{post.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{post.kind} · {post.slides.length} slayt · durum: {post.status}</p>
        <div className="mt-4">
          <ShareButton urls={post.slides.map((_, i) => img(i))} caption={post.caption} />
        </div>
        <div className="flex gap-4 overflow-x-auto py-6 snap-x">
          {post.slides.map((_, i) => (
            <a key={i} href={img(i)} target="_blank" rel="noreferrer" className="shrink-0 snap-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img(i)} alt={`Slayt ${i + 1}`} width={324} height={405} className="w-[324px] h-[405px] rounded-2xl border border-slate-200 bg-white" />
            </a>
          ))}
        </div>
        {post.video_url && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-black text-slate-900">Reels videosu</h2>
              <a href={post.video_url} download className="text-sm font-bold text-blue-600 hover:underline">İndir</a>
            </div>
            <video src={post.video_url} controls playsInline preload="metadata" className="w-[270px] h-[480px] rounded-2xl bg-black" />
            {post.reel_caption && (
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-slate-900">Reels açıklama metni</h3>
                  <CopyButton text={post.reel_caption} />
                </div>
                <pre className="whitespace-pre-wrap text-sm text-slate-700 font-sans">{post.reel_caption}</pre>
              </div>
            )}
          </div>
        )}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-black text-slate-900">{post.video_url ? 'Carousel açıklama metni' : 'Açıklama metni'}</h2>
            <CopyButton text={post.caption} />
          </div>
          <pre className="whitespace-pre-wrap text-sm text-slate-700 font-sans">{post.caption}</pre>
        </div>
      </div>
    </main>
  );
}
