'use client';

import React, { useEffect, useState } from 'react';
// Çerezli istemci: oturum sunucuya da gider (middleware, /admin, /profil girişi görür). Eskiden yalnız tarayıcı hafızasına yazılıyordu.
import { createClient } from '@/lib/supabase/client';
const supabase = createClient();
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Heart, Bell, Trash2, ExternalLink, LogOut } from 'lucide-react';
import { FeatureFlags } from '@/lib/feature-flags';

export default function HesabimPage() {
  const [activeTab, setActiveTab] = useState<'favorites' | 'alerts'>('favorites');
  const [user, setUser] = useState<any>(null);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    checkUser();
  }, []);

  async function checkUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/giris');
      return;
    }
    setUser(user);
    await loadData(user.id);
  }

  async function loadData(userId: string) {
    setLoading(true);
    
    // Favorileri Yükle
    const { data: favs } = await supabase
      .from('user_favorites')
      .select(`
        id,
        created_at,
        products (
          id,
          title,
          image_url,
          slug,
          product_prices (price)
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (favs) setFavorites(favs);

    // Alarmları Yükle
    const { data: alrts } = await supabase
      .from('price_alerts')
      .select(`
        id,
        target_price,
        is_active,
        created_at,
        products (
          id,
          title,
          image_url,
          slug,
          product_prices (price)
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (alrts) setAlerts(alrts);
    
    setLoading(false);
  }

  async function removeFavorite(favId: number) {
    await supabase.from('user_favorites').delete().eq('id', favId);
    setFavorites(favorites.filter(f => f.id !== favId));
  }

  async function removeAlert(alertId: number) {
    await supabase.from('price_alerts').delete().eq('id', alertId);
    setAlerts(alerts.filter(a => a.id !== alertId));
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/giris');
  }

  // Fiyat hesaplama yardımcısı
  const getMinPrice = (prices: any[]) => {
    if (!prices || prices.length === 0) return 0;
    return Math.min(...prices.map((p: any) => p.price));
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="max-w-5xl mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-xl p-4 md:p-6 border border-slate-200 mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">Hesabım</h1>
            <p className="text-sm text-slate-500 mt-0.5 break-all">{user.email}</p>
          </div>
          <button onClick={handleLogout} className="shrink-0 flex items-center gap-2 px-4 h-10 border border-slate-300 text-slate-700 hover:border-rose-300 hover:text-rose-600 rounded-lg text-sm font-semibold transition-colors">
            <LogOut className="w-4 h-4" aria-hidden="true" /> Çıkış yap
          </button>
        </div>

        {/* Tabs */}
        {FeatureFlags.ENABLE_PRICE_ALERTS && (
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab('favorites')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 h-11 rounded-lg text-sm font-semibold transition-colors border ${activeTab === 'favorites' ? 'bg-primary border-primary text-white' : 'bg-white text-slate-700 border-slate-300 hover:border-primary'}`}
          >
            <Heart className={`w-4 h-4 ${activeTab === 'favorites' ? 'fill-current' : ''}`} /> Favorilerim
          </button>
          <button
            onClick={() => setActiveTab('alerts')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 h-11 rounded-lg text-sm font-semibold transition-colors border ${activeTab === 'alerts' ? 'bg-primary border-primary text-white' : 'bg-white text-slate-700 border-slate-300 hover:border-primary'}`}
          >
            <Bell className={`w-4 h-4 ${activeTab === 'alerts' ? 'fill-current' : ''}`} /> Fiyat alarmlarım
          </button>
        </div>
        )}
        {!FeatureFlags.ENABLE_PRICE_ALERTS && <h2 className="text-base font-bold text-slate-900 mb-3">Favorilerim</h2>}

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {[1,2,3].map(i => <div key={i} className="h-64 bg-slate-200 rounded-xl animate-pulse"></div>)}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {activeTab === 'favorites' && favorites.length === 0 && (
              <div className="col-span-full py-12 px-4 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
                Henüz hiç favori ürününüz yok. 
              </div>
            )}
            
            {activeTab === 'favorites' && favorites.map(fav => {
              const product = fav.products;
              const minPrice = getMinPrice(product.product_prices);
              return (
                <div key={fav.id} className="bg-white rounded-xl p-3 border border-slate-200 relative group">
                  <button onClick={() => removeFavorite(fav.id)} className="absolute top-2 right-2 w-9 h-9 bg-white/90 border border-slate-200 hover:border-rose-300 text-rose-500 rounded-full flex items-center justify-center transition-colors z-10" title="Favorilerden çıkar" aria-label="Favorilerden çıkar">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className="aspect-square rounded-lg bg-white mb-3 overflow-hidden relative">
                    {product.image_url && <Image src={product.image_url} alt={product.title} fill className="object-contain p-2" />}
                  </div>
                  <h3 className="text-[13px] text-slate-900 line-clamp-2 h-10">{product.title}</h3>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-base font-bold text-slate-900">{minPrice.toLocaleString('tr-TR')} TL</span>
                    <Link href={`/urunler/${product.slug}`} className="w-9 h-9 bg-primary text-white rounded-lg flex items-center justify-center hover:bg-primary-dark transition-colors" aria-label="Ürüne git">
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}

            {activeTab === 'alerts' && alerts.length === 0 && (
              <div className="col-span-full py-12 px-4 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
                Hiç fiyat alarmınız bulunmuyor.
              </div>
            )}

            {activeTab === 'alerts' && alerts.map(alert => {
              const product = alert.products;
              const minPrice = getMinPrice(product.product_prices);
              const isTargetReached = minPrice <= alert.target_price;

              return (
                <div key={alert.id} className="bg-white rounded-xl p-3 border border-slate-200 relative group">
                  <button onClick={() => removeAlert(alert.id)} className="absolute top-4 right-4 w-8 h-8 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-full flex items-center justify-center transition-colors z-10" title="Alarmı Sil">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className="flex gap-4">
                    <div className="w-24 h-24 rounded-xl bg-slate-50 flex-shrink-0 relative overflow-hidden">
                      {product.image_url && <Image src={product.image_url} alt={product.title} fill className="object-contain p-2" />}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-900 line-clamp-2 text-xs mb-2">{product.title}</h3>
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Mevcut Fiyat</div>
                      <div className={`text-sm font-black ${isTargetReached ? 'text-emerald-500' : 'text-slate-900'}`}>{minPrice.toLocaleString('tr-TR')} TL</div>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Hedef Fiyat</div>
                      <div className="text-lg font-black text-indigo-600">{alert.target_price.toLocaleString('tr-TR')} TL</div>
                    </div>
                    {isTargetReached ? (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-lg border border-emerald-100">Hedefe Ulaştı!</span>
                    ) : (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-slate-50 text-slate-500 px-3 py-1.5 rounded-lg border border-slate-200">Bekleniyor</span>
                    )}
                  </div>
                </div>
              );
            })}

          </div>
        )}

      </div>
    </div>
  );
}
