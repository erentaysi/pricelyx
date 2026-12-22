import { TrendingDown, Award } from 'lucide-react';
import type { PriceBadgeData } from '@/lib/own-history';

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n)) + ' ₺';

/** Fiyat rozetleri: en ucuz mağazanın yalnız kendi geçmişinden (lib/own-history.ts). Gerçek düşüş yoksa hiçbir şey gösterilmez. */
export default function PriceBadges({ store, drop, lowest }: PriceBadgeData & { store: string }) {
  if (!drop && !lowest) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {lowest && (
        <p className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium px-3 py-1.5 rounded-lg">
          <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{store} için son {lowest.days} günün en düşük fiyatı · bu dönemdeki en yüksek fiyatından <strong>{tl(lowest.savings)}</strong> az</span>
        </p>
      )}
      {drop && (
        <p className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-800 text-[13px] font-medium px-3 py-1.5 rounded-lg">
          <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{store} fiyatı son 7 günde %{drop.percent} düştü ({tl(drop.amount)})</span>
        </p>
      )}
    </div>
  );
}
