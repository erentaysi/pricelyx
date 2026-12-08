'use client';

import React, { useState } from 'react';
// Çerezli istemci: oturum sunucuya da gider (middleware, /admin, /profil girişi görür). Eskiden yalnız tarayıcı hafızasına yazılıyordu.
import { createClient } from '@/lib/supabase/client';
const supabase = createClient();
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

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

  return (
    <div className="min-h-[70vh] bg-slate-50 flex flex-col justify-center py-10 px-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="text-center text-2xl font-bold text-slate-900">
          {isLogin ? 'Hesabınıza giriş yapın' : 'Yeni hesap oluşturun'}
        </h2>
        <p className="mt-1 text-center text-sm text-slate-600">
          {isLogin ? 'Favori ürünlerinizi kaydedin' : 'Üyelik ücretsizdir'}
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 px-4 rounded-xl sm:px-8 border border-slate-200">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div role="alert" className="bg-rose-50 text-rose-700 p-3 rounded-lg text-sm border border-rose-200">
                {error}
              </div>
            )}
            
            <div>
              <label htmlFor="giris-email" className="block text-sm font-semibold text-slate-700">E-posta adresi</label>
              <div className="mt-1">
                <input
                  id="giris-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="appearance-none block w-full px-3 h-12 border border-slate-300 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  placeholder="ornek@mail.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="giris-sifre" className="block text-sm font-semibold text-slate-700">Şifre</label>
              <div className="mt-1">
                <input
                  id="giris-sifre"
                  type="password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 h-12 border border-slate-300 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center h-12 px-4 rounded-lg text-sm font-semibold text-white bg-primary hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors disabled:opacity-50"
              >
                {loading ? 'Bekleniyor…' : (isLogin ? 'Giriş yap' : 'Kayıt ol')}
              </button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-500">veya</span>
              </div>
            </div>

            <div className="mt-6">
              <button
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError('');
                }}
                className="w-full flex items-center justify-center h-12 px-4 border border-slate-300 rounded-lg text-sm font-semibold text-slate-700 bg-white hover:border-primary hover:text-primary transition-colors"
              >
                {isLogin ? "Hesabın yok mu? Kayıt ol" : "Zaten üye misin? Giriş yap"}
              </button>
            </div>
          </div>
        </div>
        
        <p className="mt-6 text-center text-sm text-slate-500">
          Satıcı mısınız? <Link href="/satici/basvuru" className="inline-flex items-center text-primary hover:underline font-semibold">Mağaza başvurusu</Link>
        </p>
      </div>
    </div>
  );
}
