"use client";

import { useState, useEffect, useRef, FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, User, Search, LayoutGrid, ChevronDown } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { NAV_CATEGORIES } from '@/lib/nav-categories';
import { routes } from '@/lib/routes';

const NAV_LINKS = [
  { name: 'Tüm Ürünler', href: '/urunler' },
  { name: 'Kampanyalar', href: '/kampanyalar' },
  { name: 'Rehber', href: '/blog' },
];

function HeaderSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  // Arama sayfasında kutu aranan kelimeyle dolu kalsın (useSearchParams statik sayfaları istemciye düşürür).
  useEffect(() => { setQ(new URLSearchParams(window.location.search).get('q') || ''); }, [pathname]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) router.push(`/urunler?q=${encodeURIComponent(term)}`);
  };
  return (
    <form onSubmit={submit} role="search" className="flex w-full h-11 rounded-lg border-2 border-primary bg-white overflow-hidden focus-within:ring-2 focus-within:ring-primary/20">
      <label htmlFor={autoFocus ? 'q-mobile' : 'q-desktop'} className="sr-only">Ürün ara</label>
      <input
        id={autoFocus ? 'q-mobile' : 'q-desktop'}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Ürün, marka veya model ara"
        autoComplete="off"
        className="flex-1 min-w-0 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none"
      />
      <button type="submit" aria-label="Ara" className="w-12 shrink-0 bg-primary hover:bg-primary-dark text-white flex items-center justify-center transition-colors cursor-pointer">
        <Search className="w-5 h-5" aria-hidden="true" />
      </button>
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
                  <Link key={c.slug} href={routes.category(c.slug)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-primary/5 hover:text-primary transition-colors">
                    <c.icon className="w-4 h-4 text-slate-400" aria-hidden="true" /> {c.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="hidden md:block flex-1 max-w-2xl">
            <HeaderSearch />
          </div>

          <nav className="hidden lg:flex items-center gap-1 ml-auto" aria-label="Ana menü">
            {NAV_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={`px-3 h-11 flex items-center whitespace-nowrap text-sm font-medium rounded-lg hover:bg-slate-100 transition-colors ${pathname?.startsWith(l.href) ? 'text-primary' : 'text-slate-600'}`}>
                {l.name}
              </Link>
            ))}
          </nav>

          <Link href={account.href} className="ml-auto lg:ml-0 h-11 px-3 flex items-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors" aria-label={account.label}>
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
                <Link key={l.href} href={l.href} className="block px-5 py-3 text-[15px] font-semibold text-slate-800 hover:bg-slate-50">{l.name}</Link>
              ))}
              <p className="px-5 pt-4 pb-2 text-xs font-semibold text-slate-500 uppercase tracking-wide">Kategoriler</p>
              {NAV_CATEGORIES.map((c) => (
                <Link key={c.slug} href={routes.category(c.slug)} className="flex items-center gap-3 px-5 py-3 text-[15px] text-slate-700 hover:bg-slate-50">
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
