"use client";

// Karşılaştırma listesi: tarayıcıda (localStorage) en çok 4 ürün. Hesap gerekmez, sunucuya gitmez.
// Sekmeler ve bileşenler arasında "piinti-compare" olayıyla eşitlenir.

import { useSyncExternalStore } from 'react';

export type CompareItem = { id: string; title: string; image?: string | null };
export const COMPARE_MAX = 4;
const KEY = 'piinti_compare';
const EVENT = 'piinti-compare';
const EMPTY: CompareItem[] = [];

let cache: { raw: string | null; items: CompareItem[] } = { raw: null, items: EMPTY };

function read(): CompareItem[] {
  if (typeof window === 'undefined') return EMPTY;
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(KEY); } catch { return EMPTY; }
  if (raw === cache.raw) return cache.items;
  let items: CompareItem[] = EMPTY;
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) {
      items = parsed.filter((x) => x && typeof x.id === 'string' && typeof x.title === 'string').slice(0, COMPARE_MAX);
    }
  } catch { /* bozuk kayıt: boş say */ }
  cache = { raw, items };
  return items;
}

function write(items: CompareItem[]) {
  try { window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, COMPARE_MAX))); } catch { /* gizli sekme vb. */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb); };
}

export function useCompare() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    items,
    has: (id: string) => items.some((x) => x.id === id),
    full: items.length >= COMPARE_MAX,
    /** Ekler ya da çıkarır. Liste doluysa eklemez ve false döner. */
    toggle: (item: CompareItem): boolean => {
      const cur = read();
      if (cur.some((x) => x.id === item.id)) { write(cur.filter((x) => x.id !== item.id)); return true; }
      if (cur.length >= COMPARE_MAX) return false;
      write([...cur, { id: item.id, title: item.title.slice(0, 140), image: item.image || null }]);
      return true;
    },
    remove: (id: string) => write(read().filter((x) => x.id !== id)),
    clear: () => write([]),
  };
}

export const compareHref = (ids: string[]) => `/karsilastir?u=${ids.join(',')}`;
