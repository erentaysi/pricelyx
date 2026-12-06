'use client';

import { useState } from 'react';

/** Telefonda tüm slaytları tek dokunuşla paylaşım menüsüne (Instagram, Galeri'ye kaydet) gönderir. */
export default function ShareButton({ urls, caption }: { urls: string[]; caption: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'unsupported' | 'error'>('idle');

  async function share() {
    setState('busy');
    try {
      const files = await Promise.all(urls.map(async (u, i) => {
        const blob = await (await fetch(u)).blob();
        return new File([blob], `piinti-${i + 1}.png`, { type: 'image/png' });
      }));
      if (!navigator.canShare?.({ files })) { setState('unsupported'); return; }
      await navigator.clipboard?.writeText(caption).catch(() => {});
      await navigator.share({ files });
      setState('idle');
    } catch (e: any) {
      setState(e?.name === 'AbortError' ? 'idle' : 'error');
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={share} disabled={state === 'busy'}
        className="px-5 py-3 min-h-[44px] rounded-xl bg-orange-500 text-white font-black disabled:opacity-60">
        {state === 'busy' ? 'Hazırlanıyor…' : 'Tüm slaytları paylaş'}
      </button>
      <p className="text-xs text-slate-500">
        {state === 'unsupported' ? 'Bu tarayıcı toplu paylaşımı desteklemiyor: görsellere uzun basıp kaydedin.'
          : state === 'error' ? 'Paylaşılamadı, tekrar deneyin ya da görsellere uzun basıp kaydedin.'
          : 'Açıklama metni panoya kopyalanır; Instagram\'da yapıştırın.'}
      </p>
    </div>
  );
}
