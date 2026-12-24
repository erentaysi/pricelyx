'use client';

import { useState, useEffect } from 'react';
import { Award, TrendingUp, TrendingDown, Zap, BarChart3, Star, Users, BadgePercent, Medal } from 'lucide-react';

// Rozetlerde emoji yerine ikon
const BADGE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  price_performance_champion: Medal,
  editor_pick: Star,
  most_popular: Users,
  best_price: BadgePercent,
  rising_star: TrendingDown,
  premium_choice: Award,
};

interface ProductScoreData {
  pricePerformanceScore: number;
  overallScore: number;
  valueScore: number;
  priceScore: number;
  featureScore: number;
  trendScore: number;
  badges: { type: string; label: string; color: string; reason: string }[];
  hasVerifiedRating?: boolean;
  reasoning: string;
  confidence: string;
}

interface Props {
  productId: string;
  /** Bir mağazanın fiyatı gizliyse (Amazon) "En uygun fiyat" rozeti gösterilmez: o mağaza daha ucuz olabilir. */
  hideBestPriceBadge?: boolean;
}

function ScoreBar({ label, score, icon }: { label: string; score: number; icon: React.ReactNode }) {
  const color = score >= 75 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">{icon} {label}</div>
        <span className="text-xs font-black text-slate-700">{score}</span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-1000 ease-out ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

export default function ScoreWidget({ productId, hideBestPriceBadge = false }: Props) {
  const [data, setData] = useState<ProductScoreData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchScore() {
      try {
        const res = await fetch(`/api/scoring?productId=${productId}`);
        if (!res.ok) throw new Error();
        const json = await res.json();
        setData(json.score);
      } catch { /* sessizce devam */ }
      finally { setLoading(false); }
    }
    if (productId) fetchScore();
  }, [productId]);

  if (loading) {
    return (
      // key: dolu kutu ayrı öğe olsun. Aynı öğe dönüşünce tarayıcı bunu sayfa zıplaması sayıyordu (CLS 0,18; Google sınırı 0,1).
      <div key="loading" className="bg-white rounded-xl p-5 border border-slate-200 animate-pulse h-40 flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Award className="w-6 h-6 text-slate-300" />
          <span className="text-xs text-slate-400 font-bold">Skor hazırlanıyor…</span>
        </div>
      </div>
    );
  }

  if (!data) return null;
  const badges = data.badges.filter((b) => !(hideBestPriceBadge && b.type === 'best_price'));

  return (
    <div key="score" className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 flex items-center justify-between border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Piinti skoru</h3>
            <p className="text-xs text-slate-500">
              Fiyat/performans analizi
            </p>
          </div>
        </div>

        {/* Ana Skor */}
        <div className="text-right">
          <div className="text-2xl font-bold text-slate-900 leading-none">{data.pricePerformanceScore}</div>
          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">/100</div>
        </div>
      </div>

      {/* Rozetler */}
      {badges.length > 0 && (
        <div className="px-4 pt-3 pb-1 flex flex-wrap gap-2">
          {badges.map((badge, idx) => {
            const BadgeIcon = BADGE_ICONS[badge.type] || Award;
            return (
            <span
              key={idx}
              title={badge.reason}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-white text-[10px] font-bold uppercase tracking-wider ${badge.color} shadow-sm cursor-help`}
            >
              <BadgeIcon className="w-3 h-3" aria-hidden="true" /> {badge.label}
            </span>
          );})}
        </div>
      )}

      {/* Skor Çubukları */}
      <div className="p-4 pt-3 space-y-3">
        <ScoreBar label="Fiyat" score={data.priceScore} icon={<Zap className="w-3 h-3" />} />
        <ScoreBar label="Değer" score={data.valueScore} icon={<TrendingUp className="w-3 h-3" />} />
        {data.hasVerifiedRating && <ScoreBar label="Kullanıcı puanı" score={data.featureScore} icon={<Award className="w-3 h-3" />} />}
        <ScoreBar label="Trend" score={data.trendScore} icon={<BarChart3 className="w-3 h-3" />} />
      </div>

      {/* Açıklama */}
      <div className="px-4 pb-4">
        <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 rounded-xl p-3 border border-slate-100">
          {data.reasoning}
        </p>
      </div>
    </div>
  );
}
