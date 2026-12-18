'use client';

import React, { useEffect, useState } from 'react';
// Çerezli istemci: oturum sunucuya da gider (middleware, /admin, /profil girişi görür). Eskiden yalnız tarayıcı hafızasına yazılıyordu.
import { createClient } from '@/lib/supabase/client';
const supabase = createClient();
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bell, Eye, EyeOff, Heart, Loader2, Store } from 'lucide-react';
import { FeatureFlags } from '@/lib/feature-flags';

const BENEFITS = [
  { icon: Heart, title: 'Favorilerin bir arada', text: 'Beğendiğin ürünleri kaydet, fiyatlarına tek sayfadan bak.' },
  ...(FeatureFlags.ENABLE_PRICE_ALERTS ? [{ icon: Bell, title: 'Fiyat alarmı', text: 'İstediğin fiyatı yaz, ürün o fiyata düşünce haberin olsun.' }] : []),
  { icon: Store, title: 'Mağazaları karşılaştır', text: 'Aynı ürünün farklı mağazalardaki fiyatlarını yan yana gör.' },
];

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.27-3.14.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  // Google'dan ya da e-posta onayından hatayla dönüldüyse (app/auth/callback)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('hata')) setError('Giriş tamamlanamadı. Lütfen tekrar deneyin.');
    // Google sayfasından "geri" ile dönülünce düğme kilitli kalmasın
    const unlock = () => setGoogleLoading(false);
    window.addEventListener('pageshow', unlock);
    return () => window.removeEventListener('pageshow', unlock);
  }, []);

  async function handleGoogle() {
    setGoogleLoading(true);
    setError('');
    // Adres Supabase'deki izinli listeyle birebir aynı olmalı: sonuna parametre ekleme.
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (oauthError) {
      setError('Google ile giriş başlatılamadı. Lütfen tekrar deneyin.');
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (isLogin) {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError('Giriş başarısız: E-posta veya şifre hatalı.');
        setLoading(false);
      } else {
        router.push('/hesabim');
        router.refresh();
      }
    } else {
      // Kayıt Ol
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Kayıt sırasında hata oluştu.');
        setLoading(false);
      } else {
        // API ile kayıt başarılı, şimdi giriş yap
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (loginErr) {
          setError('Kayıt başarılı ama giriş yapılamadı. Lütfen giriş yapmayı deneyin.');
        } else {
          router.push('/hesabim');
          router.refresh();
        }
      }
    }
  }

  const input = 'block w-full h-12 px-3 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary';

  return (
    <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center py-8 md:py-12 px-4">
      <div className="w-full max-w-md lg:max-w-5xl grid lg:grid-cols-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Tanıtım: yalnız geniş ekranda; telefonda form hemen görünsün */}
        <div className="hidden lg:flex flex-col justify-center bg-gradient-to-br from-primary to-primary-dark text-white p-10 xl:p-12">
          <p className="text-3xl font-bold leading-tight">Aynı ürüne fazla ödeme.</p>
          <p className="mt-3 text-blue-100">Üyelik ücretsiz.</p>
          <ul className="mt-8 space-y-6">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-blue-100">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 sm:p-8 lg:p-10 xl:p-12">
          <h1 className="text-2xl font-bold text-slate-900">
            {isLogin ? 'Tekrar hoş geldin' : 'Ücretsiz hesap oluştur'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isLogin ? 'Favorilerine ulaşmak için giriş yap.' : 'Favorilerini kaydetmeye hemen başla.'}
          </p>

          {error && (
            <div role="alert" className="mt-5 bg-rose-50 text-rose-700 p-3 rounded-lg text-sm border border-rose-200">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading || loading}
            className="mt-6 w-full flex items-center justify-center gap-3 h-12 px-4 border border-slate-300 rounded-lg font-semibold text-slate-800 bg-white hover:bg-slate-50 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors disabled:opacity-60"
          >
            {googleLoading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <GoogleIcon />}
            Google ile devam et
          </button>

          <div className="my-6 flex items-center gap-3 text-sm text-slate-500">
            <span className="h-px flex-1 bg-slate-200" />
            veya e-posta ile
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="giris-email" className="block mb-1 text-sm font-semibold text-slate-700">E-posta adresi</label>
              <input
                id="giris-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={input}
                placeholder="ornek@mail.com"
              />
            </div>

            <div>
              <label htmlFor="giris-sifre" className="block mb-1 text-sm font-semibold text-slate-700">Şifre</label>
              <div className="relative">
                <input
                  id="giris-sifre"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${input} pr-12`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center h-12 px-4 rounded-lg font-semibold text-white bg-primary hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors disabled:opacity-60"
            >
              {loading ? 'Bekleniyor…' : isLogin ? 'Giriş yap' : 'Kayıt ol'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {isLogin ? 'Hesabın yok mu?' : 'Zaten üye misin?'}{' '}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="font-semibold text-primary hover:underline"
            >
              {isLogin ? 'Ücretsiz kayıt ol' : 'Giriş yap'}
            </button>
          </p>
          <p className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-500">
            Satıcı mısınız? <Link href="/satici/basvuru" className="font-semibold text-primary hover:underline">Mağaza başvurusu</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
