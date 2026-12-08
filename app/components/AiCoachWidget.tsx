'use client';

import { useState, useEffect } from 'react';
import { Sparkles, TrendingUp, TrendingDown, ThumbsUp, AlertTriangle } from 'lucide-react';
import { AiCoachAnalysis } from '@/lib/ai/provider';

interface AiCoachWidgetProps {
  productId: string;
}

export default function AiCoachWidget({ productId }: AiCoachWidgetProps) {
  const [analysis, setAnalysis] = useState<AiCoachAnalysis | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchAiAnalysis() {
      try {
        setLoading(true);
        setError(null);
        
        const res = await fetch('/api/ai-coach', {
          signal: AbortSignal.timeout(45_000),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId })
        });

        if (!res.ok) {
          // 422: yeterli veri yok, 429: çok istek. Sunucunun açıklaması gösterilir.
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'AI Coach verisi alınamadı.');
        }

        const data = await res.json();
        setAnalysis(data.analysis);
      } catch (err: any) {
        setError(err.message || 'Bir hata oluştu.');
      } finally {
        setLoading(false);
      }
    }

    if (productId) {
      fetchAiAnalysis();
    }
  }, [productId]);

  if (loading) {
    return (
      <div role="status" className="bg-white rounded-xl p-5 border border-slate-200 animate-pulse flex items-center justify-center h-40">
        <div className="flex flex-col items-center gap-3">
          <Sparkles className="w-8 h-8 text-indigo-400" aria-hidden="true" />
          <span className="text-sm font-bold text-indigo-500">Mağaza fiyatları ve fiyat geçmişi inceleniyor…</span>
          <span className="text-xs text-indigo-400">İlk analiz 10-20 saniye sürebilir</span>
        </div>
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-slate-400" />
        <span className="text-sm font-medium text-slate-500">Fiyat analizi şu an hazırlanamadı. Mağaza fiyatlarını yukarıdaki listeden karşılaştırabilirsin.</span>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl p-4 md:p-5 border border-slate-200 text-slate-900">
      {/* Background Decor */}
      
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-primary" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base md:text-lg font-bold">Yapay zekâ değerlendirmesi</h2>
          <p className="text-xs text-slate-500">Mağaza fiyatları ve fiyat geçmişine göre otomatik yorum</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* Sol Sütun: Özet & Aksiyon */}
        <div className="space-y-3">
          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <h3 className="text-xs text-slate-500 mb-1 font-semibold">Özet Değerlendirme</h3>
            <p className="text-slate-700 text-sm leading-relaxed">{analysis.buyAdvice}</p>
          </div>

          <div className="flex gap-4">
            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 flex-1">
              <span className="block text-xs text-slate-500 mb-1 font-semibold">F/P Skoru</span>
              <div className="text-2xl font-bold text-slate-900">{analysis.pricePerformanceScore}<span className="text-base text-slate-400">/10</span></div>
            </div>
            <div className={`rounded-lg p-4 flex-1 flex items-center justify-center gap-2 border ${analysis.isWorthBuyingNow ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              {analysis.isWorthBuyingNow ? <TrendingDown className="w-6 h-6" /> : <TrendingUp className="w-6 h-6" />}
              <span className="font-bold">{analysis.isWorthBuyingNow ? 'Alım Fırsatı' : 'Bekle'}</span>
            </div>
          </div>
        </div>

        {/* Sağ Sütun: Artılar Eksiler & Alternatifler */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-emerald-50/60 rounded-lg p-3 border border-emerald-200">
              <div className="flex items-center gap-2 mb-3">
                <ThumbsUp className="w-4 h-4 text-emerald-700" />
                <h4 className="text-xs font-semibold text-emerald-700">Artılar</h4>
              </div>
              <ul className="space-y-2">
                {analysis.pros.slice(0,3).map((p, i) => (
                  <li key={i} className="text-[13px] text-slate-700 flex items-start gap-2">
                    <span className="text-emerald-500 mt-0.5">•</span> {p}
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="bg-rose-50/60 rounded-lg p-3 border border-rose-200">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-rose-700" />
                <h4 className="text-xs font-semibold text-rose-700">Eksiler</h4>
              </div>
              <ul className="space-y-2">
                {analysis.cons.slice(0,3).map((c, i) => (
                  <li key={i} className="text-[13px] text-slate-700 flex items-start gap-2">
                    <span className="text-rose-500 mt-0.5">•</span> {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <h4 className="text-xs font-semibold text-slate-500 mb-1">Daha İyi Alternatifler</h4>
            <div className="space-y-2">
              {analysis.betterAlternatives.length > 0 ? analysis.betterAlternatives.slice(0,2).map((alt, i) => (
                <div key={i} className="text-[13px]">
                  <span className="text-slate-900 font-semibold">{alt.name}:</span> <span className="text-slate-600">{alt.reason}</span>
                </div>
              )) : (
                <div className="text-xs text-slate-500">Şu an bu bütçede daha iyi bir alternatif yok.</div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
