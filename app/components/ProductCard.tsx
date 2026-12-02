"use client";

import Link from "next/link";
import Image from "next/image";
import { Store, Star, TrendingDown, Target, Clock, Minus } from "lucide-react";
import { generateProductSlug } from "@/lib/utils";
import { routes } from "@/lib/routes";
import { analyzePriceTrend } from "@/lib/analytics";
import { isPriceStale } from "@/lib/price-utils";
import { getVerifiedRating, formatRatingSource } from "@/lib/ratings";

interface ProductCardProps {
  product: any;
}

export default function ProductCard({ product }: ProductCardProps) {
  // Kaynağı doğrulanamayan puan gösterilmez (bkz. lib/ratings.ts); varsayılan puan yok.
  const verifiedRating = getVerifiedRating(product);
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

  const analytics = analyzePriceTrend(product.price_history || [], minPrice);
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

  return (
    <Link href={product.slug ? routes.product(product.slug) : `/urun/${generateProductSlug(product.title, product.id)}`} className="group h-full">
      <div className="bg-white rounded-3xl border border-slate-100 hover:border-primary/20 hover:shadow-2xl hover:shadow-primary/5 transition-all duration-500 flex flex-col h-full overflow-hidden relative">
        
        {/* Badges Container */}
        <div className="absolute top-4 left-4 right-4 flex flex-wrap gap-2 z-20 pointer-events-none">
          {/* "Trend" etiketi kaldırıldı: ürünlerin %86'sında işaretliydi, bilgi taşımıyordu. */}
          
          {/* Analytics Badge: güncel fiyat ve yeterli geçmiş yoksa gösterilmez */}
          {analytics.trend !== 'insufficient_data' && <div className={`bg-${analytics.color}-500 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg uppercase tracking-widest flex items-center gap-1 flex-shrink-0`}>
            <TrendIcon className="w-3 h-3" aria-hidden="true" /> {analytics.title}
          </div>}
        </div>

        {/* Image Section */}
        <div className="relative h-56 bg-slate-50 flex items-center justify-center overflow-hidden p-8 pt-12">
          {(!product.image_url || !(product.image_url?.startsWith('http') || product.image_url?.includes('data:image'))) ? (
            <div className="relative w-full h-full opacity-60 mix-blend-multiply group-hover:opacity-100 transition-opacity duration-500">
              <Image src="/logo.jpg" alt="Görsel Bekleniyor" fill className="object-contain p-4" loading="lazy" />
            </div>
          ) : (
            <div className="relative w-full h-full">
              <Image 
                src={product.image_url.replace('http://', 'https://')} 
                alt={`${product.title} - En Uygun Fiyatlarla Piinti'de`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-contain group-hover:scale-110 transition-transform duration-500" 
                loading="lazy"
              />
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className="p-6 flex flex-col flex-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black text-primary uppercase tracking-widest">{brandName || ' '}</span>
            {verifiedRating && (
              <div className="flex items-center gap-1" title={formatRatingSource(verifiedRating)}>
                <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                <span className="text-xs font-bold text-slate-700">{verifiedRating.rating.toFixed(1)}</span>
              </div>
            )}
          </div>
          
          <h3 className="font-bold text-slate-800 mb-4 line-clamp-2 min-h-[2.5rem] text-base leading-5 overflow-hidden group-hover:text-primary transition-colors">
            {product.title}
          </h3>

          <div className="mt-auto">
            <div className="flex flex-col mb-4">
              <span className="text-[11px] font-bold text-slate-500 mb-1">{cheapestStore && minPrice > 0 ? <>En ucuz: <span className="text-slate-700">{cheapestStore}</span></> : 'En düşük fiyat'}</span>
              <div className={`text-2xl font-black ${minPrice > 0 ? (analytics.trend === 'best' || analytics.trend === 'good' ? 'text-emerald-600' : analytics.trend === 'bad' ? 'text-rose-600' : 'text-slate-900') : 'text-slate-400 text-lg'}`}>
                {minPrice > 0 ? trPrice(minPrice) : 'Güncel fiyat yok'}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
              <div className={`flex items-center gap-1.5 text-[11px] font-bold ${storeCount >= 2 ? 'text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md' : 'text-slate-500'}`}>
                <Store className="w-3.5 h-3.5" aria-hidden="true" /> {storeCount > 0 ? `${storeCount} mağazada` : 'Fiyatı eski'}
              </div>
              {isLG ? (
                <button onClick={handleLgClick} className="bg-[#A50034] text-white px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-[#800028] transition-colors relative z-20 shadow-md flex items-center gap-1">
                  LG.com'da Gör
                </button>
              ) : (
                <div className="text-[10px] font-black text-primary uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                  İncele →
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
