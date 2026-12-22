"use client";

import { useState, useEffect, useRef, FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, User, Search, LayoutGrid, ChevronDown } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { NAV_CATEGORIES } from '@/lib/nav-categories';
import { routes } from '@/lib/routes';
import BarcodeScanButton from './BarcodeScanButton';

const NAV_LINKS = [
  { name: 'Tüm Ürünler', href: '/urunler' },
  { name: 'Kampanyalar', href: '/kampanyalar' },
  { name: 'Broşürler', href: '/brosurler' },
  { name: 'Rehber', href: '/blog' },
];

type Suggestion = { slug: string; title: string; price: number; stores: number };
const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(n);

function HeaderSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [links, setLinks] = useState<{ label: string; href: string }[]>([]);
  const [corrected, setCorrected] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLFormElement>(null);
  // Arama sayfasında kutu aranan kelimeyle dolu kalsın (useSearchParams statik sayfaları istemciye düşürür).
  useEffect(() => { setQ(new URLSearchParams(window.location.search).get('q') || ''); setOpen(false); }, [pathname]);

  // Yazarken öneri: 250 ms bekler, en çok mağazada satılan 6 ürünü getirir.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || /^[\d\s-]+$/.test(term)) { setItems([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search-suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json()).then((d) => { setItems(d.items || []); setLinks(d.links || []); setCorrected(d.corrected || ''); setActive(-1); }).catch(() => {});
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (active >= 0 && items[active]) { router.push(routes.product(items[active].slug)); return; }
    const term = q.trim();
    if (term) router.push(`/urunler?q=${encodeURIComponent(term)}`);
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? items.length - 1 : i - 1)); }
    else if (e.key === 'Escape') setOpen(false);
  };
  const listId = autoFocus ? 'q-mobile-list' : 'q-desktop-list';
  const showList = open && items.length > 0;
  return (
    <form ref={boxRef} onSubmit={submit} role="search" className="relative flex w-full h-11 rounded-lg border-2 border-primary bg-white focus-within:ring-2 focus-within:ring-primary/20">
      <label htmlFor={autoFocus ? 'q-mobile' : 'q-desktop'} className="sr-only">Ürün ara</label>
      <input
        id={autoFocus ? 'q-mobile' : 'q-desktop'}
        type="search"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        placeholder="Ürün, marka, model kodu veya barkod ara"
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="flex-1 min-w-0 px-4 rounded-l-md text-[15px] text-slate-900 placeholder:text-slate-400 outline-none"
      />
      <BarcodeScanButton />
      <button type="submit" aria-label="Ara" className="w-12 shrink-0 rounded-r-md bg-primary hover:bg-primary-dark text-white flex items-center justify-center transition-colors cursor-pointer">
        <Search className="w-5 h-5" aria-hidden="true" />
      </button>
      {showList && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full mt-1 z-50 max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {corrected && (
            <li role="presentation" className="px-3 py-1.5 text-xs text-slate-600">Bunu mu demek istedin: <strong>{corrected}</strong></li>
          )}
          {links.map((l) => (
            <li key={l.href} role="option" aria-selected={false}>
              <Link prefetch={false} href={l.href} onClick={() => setOpen(false)} className="block px-3 py-2 text-sm font-semibold text-primary hover:bg-slate-50">{l.label}</Link>
            </li>
          ))}
          {items.map((it, i) => (
            <li key={it.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <Link
                prefetch={false} href={routes.product(it.slug)}
                onClick={() => setOpen(false)}
                className={`flex items-center justify-between gap-3 px-3 py-2 text-sm ${i === active ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
              >
                <span className="line-clamp-2 text-slate-800">{it.title}</span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold text-slate-900">{tl(it.price)} TL</span>
                  <span className="block text-xs text-slate-500">{it.stores > 1 ? `${it.stores} mağaza` : '1 mağaza'}</span>
                </span>
              </Link>
            </li>
          ))}
          <li role="option" aria-selected={false}>
            <button type="submit" className="w-full px-3 py-2 text-left text-sm font-medium text-primary hover:bg-slate-50 cursor-pointer">
              &quot;{q.trim()}&quot; için tüm sonuçlar
            </button>
          </li>
        </ul>
      )}
    </form>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [session, setSession] = useState<any>(null);
  const catRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  // Sayfa değişince açık menüler kapanır.
  useEffect(() => { setMenuOpen(false); setCatOpen(false); }, [pathname]);

  useEffect(() => {
    if (!catOpen) return;
    const onDown = (e: MouseEvent) => { if (catRef.current && !catRef.current.contains(e.target as Node)) setCatOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCatOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [catOpen]);

  const account = session
    ? { href: '/hesabim', label: 'Hesabım' }
    : { href: '/giris', label: 'Giriş Yap' };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-3 md:gap-5 h-16">
          <button
            onClick={() => setMenuOpen(true)}
            className="md:hidden -ml-2 w-11 h-11 flex items-center justify-center text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Menüyü aç"
          >
            <Menu className="w-6 h-6" />
          </button>

          <Link href="/" className="shrink-0" aria-label="Piinti anasayfa">
            <Image src="/brand/piinti-logo.png" alt="Piinti" width={358} height={160} priority className="h-9 w-auto md:h-10" />
          </Link>

          <div ref={catRef} className="relative hidden md:block">
            <button
              onClick={() => setCatOpen((v) => !v)}
              aria-expanded={catOpen}
              aria-haspopup="true"
              className="h-11 px-4 flex items-center gap-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" aria-hidden="true" /> Kategoriler
              <ChevronDown className={`w-4 h-4 transition-transform ${catOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {catOpen && (
              <div className="absolute left-0 top-full mt-2 w-[520px] bg-white rounded-xl border border-slate-200 shadow-xl p-3 grid grid-cols-2 gap-1">
                {NAV_CATEGORIES.map((c) => (
                  <Link key={c.slug} prefetch={false} href={routes.category(c.slug)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-primary/5 hover:text-primary transition-colors">
                    <c.icon className="w-4 h-4 text-slate-400" aria-hidden="true" /> {c.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="hidden md:block flex-1 min-w-0 max-w-2xl">
            <HeaderSearch />
          </div>

          <nav className="hidden lg:flex items-center gap-1 ml-auto" aria-label="Ana menü">
            {NAV_LINKS.map((l) => (
              <Link key={l.href} prefetch={false} href={l.href} className={`px-2 xl:px-3 h-11 flex items-center whitespace-nowrap text-sm font-medium rounded-lg hover:bg-slate-100 transition-colors ${pathname?.startsWith(l.href) ? 'text-primary' : 'text-slate-600'}`}>
                {l.name}
              </Link>
            ))}
          </nav>

          <Link prefetch={false} href={account.href} className="ml-auto lg:ml-0 h-11 px-3 flex items-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors" aria-label={account.label}>
            <User className="w-5 h-5" aria-hidden="true" />
            <span className="hidden sm:inline">{account.label}</span>
          </Link>
        </div>

        <div className="md:hidden pb-3">
          <HeaderSearch autoFocus />
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menü">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[85%] max-w-sm bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between h-16 px-4 border-b border-slate-100">
              <Image src="/brand/piinti-logo.png" alt="Piinti" width={358} height={160} className="h-8 w-auto" />
              <button onClick={() => setMenuOpen(false)} className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer" aria-label="Menüyü kapat">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 py-2">
              {NAV_LINKS.map((l) => (
                <Link key={l.href} prefetch={false} href={l.href} className="block px-5 py-3 text-[15px] font-semibold text-slate-800 hover:bg-slate-50">{l.name}</Link>
              ))}
              <p className="px-5 pt-4 pb-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Kategoriler</p>
              {NAV_CATEGORIES.map((c) => (
                <Link key={c.slug} prefetch={false} href={routes.category(c.slug)} className="flex items-center gap-3 px-5 py-3 text-[15px] text-slate-700 hover:bg-slate-50">
                  <c.icon className="w-5 h-5 text-slate-400" aria-hidden="true" /> {c.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
