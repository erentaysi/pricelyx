'use client';

import { useState } from 'react';

export default function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}
      className="px-4 py-2 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold"
    >
      {done ? 'Kopyalandı' : 'Metni kopyala'}
    </button>
  );
}
