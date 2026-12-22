import React from 'react';
import Image from 'next/image';
import { Store, Truck, ChevronRight } from 'lucide-react';
import OutboundLink from '@/app/components/OutboundLink';
import { buildOutboundLink } from '@/lib/affiliate';
import { allSoldOut, buyableOffers, isAmazonPrice } from '@/lib/price-utils';
import { offerColor } from '@/lib/offer-color';

interface StoreListViewProps {
  productId: string;
  productTitle: string;
  prices: any[]; // sortedPrices array
}

function trPrice(price: number) {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(price)) + ' ₺';
}

/** Mağaza fiyat tablosu: en ucuz satır vurgulu, her satırda mağaza, güncellenme zamanı, fiyat ve "Mağazaya git". */
export default function StoreListView({ productId, productTitle, prices }: StoreListViewProps) {
  // Sadece taze ve geçerli fiyatlı mağazalar
  const activePrices = prices.filter((p: any) => !p.isStale && p.price > 0);
  // Mağaza sayısı: birleştirilmiş kartlarda aynı mağazanın iki ilanı olabilir (renk, satıcı), bir mağaza sayılır.
  const activeStoreCount = new Set(activePrices.map((p: any) => p.vendor_id ?? p.vendors?.name ?? p.product_url)).size;
  // "En ucuz" vurgusu sadece taze ve stokta olan satırlar arasından seçilsin
  const buyable = buyableOffers(activePrices);
  const buyableStoreCount = new Set(buyable.map((p: any) => p.vendor_id ?? p.vendors?.name ?? p.product_url)).size;
  const lowestFreshPrice = buyable.length > 0 ? Math.min(...buyable.map((p: any) => p.price)) : null;
  const highestFreshPrice = activePrices.length > 0 ? Math.max(...activePrices.map((p: any) => p.price)) : null;
  const priceHidden = (p: any) => isAmazonPrice(p) && (Boolean(p.isStale) || !(Number(p.price) > 0));
  // "En ucuz" yalnız en az iki mağazanın fiyatı biliniyorsa ve fiyatı gizli Amazon satırı yoksa söylenir (Amazon daha ucuz olabilir).
  const canSayCheapest = !allSoldOut(activePrices) && buyableStoreCount > 1 && !prices.some(priceHidden);
  // En pahalı en ucuzun 2 katından fazlaysa, mağazalar farklı paket/model satıyor olabilir: kullanıcı uyarılır.
  const bigSpread = activePrices.length > 1 && highestFreshPrice !== null && highestFreshPrice >= Math.min(...activePrices.map((p: any) => p.price)) * 2;

  return (
    <section id="fiyatlar" aria-labelledby="fiyatlar-baslik" className="bg-white border border-slate-200 rounded-xl overflow-hidden scroll-mt-28">
      <div className="px-4 md:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
        <h2 id="fiyatlar-baslik" className="text-base md:text-lg font-bold text-slate-900">
          {activeStoreCount > 1 ? `${activeStoreCount} mağazanın fiyatı` : 'Mağaza fiyatları'}
        </h2>
        <span className="text-xs text-slate-500">Ucuzdan pahalıya</span>
      </div>

      {bigSpread && (
        <p role="note" className="px-4 md:px-5 py-2.5 text-xs text-amber-900 bg-amber-50 border-b border-amber-200">
          Mağazalar arasındaki fiyat farkı çok büyük. Paket adedi, beden, renk ya da model farklı olabilir; almadan önce mağaza sayfasında ürün özelliklerini kontrol edin.
        </p>
      )}

      <ul className="divide-y divide-slate-100">
        {prices.map((storeConfig: any, idx: number) => {
          const store = storeConfig.vendors;
          const isStale = Boolean(storeConfig.isStale);
          // Amazon: 24 saatten eski ya da bilinmeyen (0) fiyat gösterilmez (ortaklık kuralı);
          // ziyaretçi güncel fiyatı Amazon'da görür. Elle eklenen Amazon ürünleri fiyatsız (0) kaydedilir.
          const hidePrice = priceHidden(storeConfig);
          const isCheapest = canSayCheapest && !isStale && !hidePrice && buyable.includes(storeConfig) && storeConfig.price === lowestFreshPrice;
          const diff = !isStale && !hidePrice && lowestFreshPrice !== null ? storeConfig.price - lowestFreshPrice : 0;
          const hasLink = storeConfig.product_url && String(storeConfig.product_url).startsWith('http');

          const otherColor = hasLink ? offerColor(productTitle, storeConfig.product_url) : null;

          // 30 günden eski kaydın stoğu da eskidir: gösterilmez
          const stock = isStale
            ? null
            : storeConfig.in_stock === true
            ? { text: 'Stokta', cls: 'text-emerald-600' }
            : storeConfig.in_stock === false
            ? { text: 'Stokta yok', cls: 'text-rose-600' }
            : null;

          return (
            <li
              key={idx}
              className={`px-4 md:px-5 py-4 flex items-center gap-3 md:gap-4 ${isCheapest ? 'bg-emerald-50/60' : ''} ${isStale && !hidePrice ? 'opacity-60' : ''}`}
            >
              <div className="hidden sm:flex w-12 h-12 md:w-14 md:h-14 rounded-lg border border-slate-200 bg-white p-1.5 items-center justify-center shrink-0">
                {store?.logo && store.logo.startsWith('http') ? (
                  <Image src={store.logo} alt="" width={48} height={48} unoptimized className="object-contain w-full h-full" />
                ) : (
                  <Store className="w-6 h-6 text-slate-300" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-slate-900 truncate">{store?.name || 'Bilinmeyen mağaza'}</span>
                  {storeConfig.seller_name && storeConfig.seller_name !== store?.name && (
                    <span className="text-xs text-slate-500 truncate">Satıcı: {storeConfig.seller_name}</span>
                  )}
                  {isCheapest && (
                    <span className="bg-emerald-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded">En ucuz</span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                  {storeConfig.shipping_info && (
                    <span className="inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5" aria-hidden="true" /> {storeConfig.shipping_info}</span>
                  )}
                  {otherColor && <span className="font-medium text-amber-700">Bu mağazadaki renk: {otherColor}</span>}
                  {!hidePrice && stock && <span className={stock.cls}>{stock.text}</span>}
                  {hidePrice ? null : isStale ? (
                    <span>Güncel değil · son güncelleme {storeConfig.formattedDate || 'bilinmiyor'}</span>
                  ) : storeConfig.timeAgoText ? (
                    <span>Güncellendi: {storeConfig.timeAgoText}</span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-end md:items-center gap-2 md:gap-4 shrink-0">
                <div className="text-right">
                  {hidePrice ? (
                    <span className="text-sm font-medium text-slate-600">Fiyat Amazon&apos;da</span>
                  ) : (
                    <>
                      <div className={`text-lg md:text-xl font-bold ${isCheapest ? 'text-emerald-700' : 'text-slate-900'}`}>{trPrice(storeConfig.price)}</div>
                      {diff > 0 && <div className="text-[11px] text-slate-500">+{trPrice(diff)}</div>}
                    </>
                  )}
                </div>
                {hasLink ? (
                  <OutboundLink
                    href={buildOutboundLink(store?.name || '', storeConfig.product_url, { productAffiliateUrl: storeConfig.affiliate_url }).url}
                    // Fiyat satırı birleşmiş bir kopya üründe olabilir: istatistik o ürünle eşleşsin
                    productId={storeConfig.product_id || productId}
                    vendorId={storeConfig.vendor_id || storeConfig.vendors?.id}
                    className={`inline-flex items-center justify-center gap-1 h-10 px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                      isCheapest ? 'bg-accent hover:bg-accent-dark text-white' : 'bg-primary hover:bg-primary-dark text-white'
                    }`}
                  >
                    {hidePrice ? "Amazon'da gör" : 'Mağazaya git'} <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </OutboundLink>
                ) : (
                  <span className="inline-flex items-center h-10 px-4 rounded-lg text-sm text-slate-400 bg-slate-100">Link yok</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {prices.length === 0 && (
        <div className="p-8 text-center text-sm text-slate-500">Bu ürün için henüz mağaza fiyatı yok.</div>
      )}
    </section>
  );
}
