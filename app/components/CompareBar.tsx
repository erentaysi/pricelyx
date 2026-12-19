"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X, GitCompareArrows } from 'lucide-react';
import { useCompare, compareHref, COMPARE_MAX } from '@/lib/compare-store';

/** Ekranın altında, seçilen ürünlerle karşılaştırma çubuğu. Karşılaştırma sayfasının kendisinde görünmez. */
export default function CompareBar() {
  const { items, remove, clear } = useCompare();
  const pathname = usePathname();
  if (!items.length || pathname?.startsWith('/karsilastir')) return null;
  const ready = items.length >= 2;

  return (
    <>
    {/* çubuk sayfanın son satırlarını örtmesin */}
    <div aria-hidden="true" className="h-16" />
    <div role="region" aria-label="Karşılaştırma listesi" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="container mx-auto flex items-center gap-3 px-4 py-2.5">
        <GitCompareArrows className="hidden h-5 w-5 shrink-0 text-primary sm:block" aria-hidden="true" />
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {items.map((it) => (
            <li key={it.id} className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-1 pl-2 pr-1 text-xs text-slate-700">
              <span className="max-w-[9rem] truncate">{it.title}</span>
              <button type="button" onClick={() => remove(it.id)} aria-label={`${it.title} karşılaştırmadan çıkar`} className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={clear} className="hidden h-10 shrink-0 rounded-lg px-3 text-sm text-slate-500 hover:text-slate-800 sm:block cursor-pointer">Temizle</button>
        {ready ? (
          <Link prefetch={false} href={compareHref(items.map((i) => i.id))} className="inline-flex h-10 shrink-0 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark transition-colors">
            Karşılaştır ({items.length}/{COMPARE_MAX})
          </Link>
        ) : (
          <span className="shrink-0 text-xs text-slate-500">1 ürün daha seç</span>
        )}
      </div>
    </div>
    </>
  );
}
