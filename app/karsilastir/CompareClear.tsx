"use client";

import { useRouter } from 'next/navigation';
import { useCompare } from '@/lib/compare-store';

/** Karşılaştırma sayfasının altında: seçimi temizle. Liste boşsa görünmez. */
export default function CompareClear() {
  const { items, clear } = useCompare();
  const router = useRouter();
  if (!items.length) return null;
  return (
    <button type="button" onClick={() => { clear(); router.push('/urunler'); }} className="h-10 rounded-lg px-3 text-sm text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline cursor-pointer">
      Seçimi temizle ve yeni karşılaştırma başlat
    </button>
  );
}
