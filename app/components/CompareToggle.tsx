"use client";

import { useState } from 'react';
import { GitCompareArrows, Check } from 'lucide-react';
import { useCompare, COMPARE_MAX } from '@/lib/compare-store';

/**
 * Karşılaştırmaya ekle/çıkar. variant="icon": ürün kartının köşesinde küçük düğme.
 * variant="button": ürün sayfasında yazılı düğme.
 */
export default function CompareToggle({ id, title, image, variant = 'icon' }: {
  id: string; title: string; image?: string | null; variant?: 'icon' | 'button';
}) {
  const { has, toggle, full } = useCompare();
  const [warn, setWarn] = useState(false);
  const on = has(id);
  const label = on ? 'Karşılaştırmadan çıkar' : full ? `En çok ${COMPARE_MAX} ürün karşılaştırılabilir` : 'Karşılaştırmaya ekle';

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = toggle({ id, title, image });
    if (!ok) { setWarn(true); setTimeout(() => setWarn(false), 2500); }
  };

  if (variant === 'button') {
    return (
      <span className="relative inline-flex">
        <button
          type="button"
          onClick={onClick}
          aria-pressed={on}
          className={`inline-flex h-11 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors cursor-pointer ${on ? 'border-primary bg-primary/5 text-primary' : 'border-slate-300 bg-white text-slate-800 hover:border-primary hover:text-primary'}`}
        >
          {on ? <Check className="h-4 w-4" aria-hidden="true" /> : <GitCompareArrows className="h-4 w-4" aria-hidden="true" />}
          {on ? 'Karşılaştırmada' : 'Karşılaştır'}
        </button>
        {warn && <span role="status" className="absolute left-0 top-full mt-1 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white">En çok {COMPARE_MAX} ürün seçebilirsin</span>}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={warn ? `En çok ${COMPARE_MAX} ürün seçebilirsin` : label}
      className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-sm transition-colors cursor-pointer ${on ? 'border-primary bg-primary text-white' : warn ? 'border-amber-400 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white/95 text-slate-600 hover:border-primary hover:text-primary'}`}
    >
      {on ? <Check className="h-4 w-4" aria-hidden="true" /> : <GitCompareArrows className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
