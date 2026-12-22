"use client";

import Link from "next/link";
import Image from "next/image";
import { Store, TrendingDown, Target, Clock, Minus } from "lucide-react";
import { generateProductSlug } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { analyzePriceTrend } from "@/lib/analytics";
import { ownHistory } from "@/lib/own-history";
import { isPriceStale } from "@/lib/price-utils";
import CompareToggle from "./CompareToggle";
import PriceAlertModal from "./PriceAlertModal";
import { FeatureFlags } from "@/lib/feature-flags";

export type CardBadge = { text: string; tone: 'drop' | 'gap' };

interface ProductCardProps {
  product: any;
  /** Kartın sol üstündeki etiket (ör. "%15 düştü", "2.400 ₺ fark"). Yalnızca gerçek veriden üretilir. */
  badge?: CardBadge;
}

export default function ProductCard({ product, badge }: ProductCardProps) {
  const rawPrices = product.product_prices || [];
  const allPrices = Array.isArray(rawPrices) ? rawPrices : [rawPrices];

  // Sadece 30 günden taze fiyatlar
  const freshPrices = allPrices.filter((p: any) => !isPriceStale(p));

  const validPrices = freshPrices
    .map((p: any) => {
      if (typeof p.price === 'number') return p.price;
      if (typeof p.price === 'string') {
        let clean = p.price.replace(/[^0-9.,]/g, '');
        if (clean.includes(',') && !clean.includes('.')) clean = clean.replace(',', '.');
        else if (clean.includes(',') && clean.includes('.')) clean = clean.replace(/\./g, '').replace(',', '.');
        return parseFloat(clean) || 0;
      }
      return 0;
    })
    .filter((price: number) => price > 0 && !isNaN(price));
    
  const minPrice = validPrices.length > 0 ? Math.min(...validPrices) : 0;

  // Kaç farklı mağazada güncel fiyat var ve en ucuzu hangisi (aynı mağazanın iki satırı tek sayılır)
  const storeCount = new Set(freshPrices.map((p: any) => p.vendor_id ?? p.vendors?.id ?? p.vendors?.name)).size;
  const cheapest = freshPrices
    .filter((p: any) => Number(p.price) > 0)
    .sort((a: any, b: any) => Number(a.price) - Number(b.price))[0];
  const cheapestStore: string | null = cheapest?.vendors?.name || cheapest?.vendor?.name || null;
  const brandName: string | null = product.brands?.name || product.brand || null;
  
  const trPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(price)) + ' ₺';
  };

  const analytics = analyzePriceTrend(ownHistory(product.price_history, cheapest), minPrice);
  const TrendIcon = analytics.trend === 'best' ? TrendingDown : analytics.trend === 'good' ? Target : analytics.trend === 'bad' ? Clock : Minus;

  const isLG = product.brands?.name?.toLowerCase() === 'lg' || product.brand?.toLowerCase() === 'lg';
  const lgPrice = allPrices.find((p: any) => p.vendors?.name === 'LG Türkiye' || p.vendor?.name === 'LG Türkiye');
  
  const handleLgClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (lgPrice && lgPrice.vendors) {
      window.open(`/git/${product.id}?vendor=${lgPrice.vendor_id || lgPrice.vendors.id}`, '_blank');
    }
  };

  const href = product.slug ? routes.product(product.slug) : `/urun/${generateProductSlug(product.title, product.id)}`;
  const hasImage = product.image_url && (product.image_url.startsWith('http') || product.image_url.includes('data:image'));
  const trendTone: Record<string, string> = {
    best: 'bg-emerald-50 text-emerald-700', good: 'bg-emerald-50 text-emerald-700', bad: 'bg-amber-50 text-amber-700',
  };

  return (
    <div className="relative h-full">
    <Link prefetch={false} href={href} className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <article className="bg-white rounded-xl border border-slate-200 group-hover:border-slate-300 group-hover:shadow-md transition-[box-shadow,border-color] duration-200 flex flex-col h-full overflow-hidden">
        <div className="relative aspect-square bg-white p-4">
          {badge && (
            <span className={`absolute top-2 left-2 z-10 text-[11px] font-bold px-2 py-0.5 rounded-md ${badge.tone === 'drop' ? 'bg-emerald-600 text-white' : 'bg-accent text-white'}`}>
              {badge.text}
            </span>
          )}
          <div className="relative w-full h-full">
            <Image
              src={hasImage ? product.image_url.replace('http://', 'https://') : '/brand/piinti-logo.png'}
              alt={product.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              className={`object-contain ${hasImage ? '' : 'opacity-30 p-6'}`}
              loading="lazy"
            />
          </div>
        </div>

        <div className="px-3 pb-3 pt-1 flex flex-col flex-1">
          {brandName && <span className="text-[11px] font-semibold text-slate-500 truncate">{brandName}</span>}
          <h3 className="text-[13px] leading-[18px] text-slate-800 line-clamp-3 md:line-clamp-2 min-h-[36px] group-hover:text-primary transition-colors">
            {product.title}
          </h3>

          <div className="mt-2 flex items-center gap-1 flex-wrap min-h-[18px]">
            {storeCount >= 2 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <Store className="w-3.5 h-3.5" aria-hidden="true" /> {storeCount} mağazada en ucuz
              </span>
            ) : storeCount === 1 ? (
              <span className="text-[11px] text-slate-500">Tek mağazada</span>
            ) : null}
            {analytics.trend !== 'insufficient_data' && (
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${trendTone[analytics.trend] || 'bg-slate-100 text-slate-600'}`}>
                <TrendIcon className="w-3 h-3" aria-hidden="true" /> {analytics.title}
              </span>
            )}
          </div>

          <div className="mt-auto pt-2">
            {cheapestStore && minPrice > 0 && <div className="text-[11px] text-slate-500 truncate">{cheapestStore}</div>}
            <div className={`font-bold tracking-tight ${minPrice > 0 ? 'text-lg text-slate-900' : 'text-sm text-slate-400'}`}>
              {minPrice > 0 ? trPrice(minPrice) : 'Güncel fiyat yok'}
            </div>
            {isLG && lgPrice ? (
              <button onClick={handleLgClick} className="mt-2 w-full h-9 rounded-lg bg-[#A50034] hover:bg-[#800028] text-white text-xs font-semibold transition-colors cursor-pointer">
                LG.com&apos;da gör
              </button>
            ) : (
              <div className="mt-2 h-9 rounded-lg bg-primary/5 group-hover:bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center transition-colors">
                {storeCount >= 2 ? `${storeCount} fiyatı karşılaştır` : 'Fiyatı incele'}
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
    {/* Karşılaştır düğmesi linkin dışında: link içinde düğme olmaz */}
    <div className="absolute top-2 right-2 z-10 flex flex-col gap-1.5">
      <CompareToggle id={product.id} title={product.title} image={hasImage ? product.image_url : null} />
      {/* Alarm yalnız güncel fiyatı olan üründe: hedef fiyat bugünkü fiyattan hesaplanır */}
      {FeatureFlags.ENABLE_PRICE_ALERTS && minPrice > 0 && (
        <PriceAlertModal variant="icon" productId={product.id} productTitle={product.title} currentPrice={minPrice} />
      )}
    </div>
    </div>
  );
}
