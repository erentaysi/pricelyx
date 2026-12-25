// Piinti - Türkiye'nin Akıllı Fiyat Karşılaştırma Motoru (Redeploy Trigger)
import type { Metadata, Viewport } from "next";
import "./globals.css";
import Link from 'next/link';
import Image from 'next/image';
import { Instagram, Send, Mail } from 'lucide-react';
import { SUPPORT_EMAIL } from '@/lib/contact';
import { ALL_CATEGORIES } from '@/lib/nav-categories';
import Navbar from './components/Navbar';
import CompareBar from './components/CompareBar';
import GoogleAnalytics from './components/GoogleAnalytics';
import ServiceWorkerRegister from './components/ServiceWorkerRegister';
import { Suspense } from 'react';
import { SITE_URL } from '@/lib/routes';
import { generateSeoSlug } from '@/lib/utils';
import { getOpenStoreSlugs } from '@/lib/stores';

// Öne çıkan mağazalar; sayfası kapalı olan (engelli, ürünsüz) gösterilmez. Tamamı /magaza sayfasında.
const FOOTER_STORES = ['Hepsiburada', 'Trendyol', 'Teknosa', 'Vatan Bilgisayar', 'Turkcell', 'D&R', 'Karaca', 'Gratis', 'Rossmann', 'Koçtaş', 'English Home', 'Sportive', 'Puma', 'itopya', 'Troy', 'Boyner', 'IKEA', 'Beymen'];

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Piinti | Fiyat Karşılaştırma ve Fiyat Geçmişi",
    template: "%s | Piinti"
  },
  description: "Farklı mağazalardaki fiyatları ve fiyat geçmişini tek adreste karşılaştırın, satın almadan önce en uygun teklifi görün.",
  openGraph: {
    title: "Piinti | Akıllı Alışveriş ve Fiyat Karşılaştırma",
    description: "Mağaza fiyatlarını ve fiyat geçmişini karşılaştırarak daha bilinçli alışveriş yapın.",
    url: "https://www.piinti.com",
    siteName: "Piinti",
    locale: "tr_TR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Piinti | Akıllı Alışverişin Ayrıcalıklı Adresi",
    description: "Kaliteden ödün vermeden en iyi fiyata ulaşın.",
  },
  alternates: {
    languages: {
      'tr-TR': '/',
    },
  },
  applicationName: 'Piinti',
  appleWebApp: { capable: true, title: 'Piinti', statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
  formatDetection: { telephone: false },
  verification: {
    google: "5TdZaOAWcRe2uFNBAaQeuJRV9jrGhnu_gPKcj6NtJoc",
  },
  other: {
    'verify-admitad': ['e3ccfa16cb'],
  },
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="bg-gray-50 font-sans antialiased text-slate-900">
        <Suspense fallback={null}>
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID || ""} />
        </Suspense>
        <ServiceWorkerRegister />
        <Navbar />
        <main className="min-h-screen">
          {children}
        </main>
        <Footer />
        <CompareBar />
      </body>
    </html>
  );
}


async function Footer() {
  const open = await getOpenStoreSlugs().catch(() => null); // okunamazsa liste olduğu gibi kalır
  const stores = FOOTER_STORES.map((name) => ({ name, slug: generateSeoSlug(name) })).filter((s) => !open || open.includes(s.slug));
  const col = 'text-[13px] text-slate-600 hover:text-primary transition-colors';
  return (
    <footer className="bg-white border-t border-slate-200">
      <div className="container mx-auto px-4 pt-10 pb-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link href="/" aria-label="Piinti anasayfa" className="inline-block">
              <Image src="/brand/piinti-logo.png" alt="Piinti" width={358} height={160} className="h-9 w-auto" />
            </Link>
            <p className="text-[13px] text-slate-600 leading-relaxed mt-3 max-w-sm">
              Piinti aynı ürünün farklı mağazalardaki fiyatlarını ve fiyat geçmişini yan yana gösterir. Satış yapmaz; seni en ucuz mağazaya yönlendirir.
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              <a href="https://www.instagram.com/piinti.tr" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:text-primary hover:border-primary/40 transition-colors"><Instagram className="w-4 h-4" /></a>
              <a href="https://t.me/piinti" target="_blank" rel="noopener noreferrer" aria-label="Telegram fırsat kanalı" className="h-10 px-3 rounded-lg border border-slate-200 flex items-center gap-2 text-[13px] font-semibold text-slate-600 hover:text-primary hover:border-primary/40 transition-colors"><Send className="w-4 h-4" /> Telegram fırsat kanalı</a>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="h-10 px-3 rounded-lg border border-slate-200 flex items-center gap-2 text-[13px] font-semibold text-slate-600 hover:text-primary hover:border-primary/40 transition-colors"><Mail className="w-4 h-4" aria-hidden="true" /> {SUPPORT_EMAIL}</a>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-3">Piinti</h2>
            <ul className="space-y-2">
              <li><Link href="/urunler" className={col}>Tüm ürünler</Link></li>
              <li><Link href="/kampanyalar" className={col}>Kampanyalar</Link></li>
              <li><Link href="/brosurler" prefetch={false} className={col}>Market broşürleri</Link></li>
              <li><Link href="/blog" className={col}>Rehber & Blog</Link></li>
              <li><Link href="/hakkimizda" className={col}>Hakkımızda</Link></li>
              <li><Link href="/iletisim" className={col}>İletişim</Link></li>
              <li><Link href="/kariyer" className={col}>Kariyer</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-3">Yardım</h2>
            <ul className="space-y-2">
              <li><Link href="/sss" className={col}>Sıkça sorulan sorular</Link></li>
              <li><Link href="/sartlar" className={col}>Kullanım koşulları</Link></li>
              <li><Link href="/gizlilik" className={col}>Gizlilik politikası</Link></li>
              <li><Link href="/satici/basvuru" className={col}>Mağazanı ekle</Link></li>
              <li><Link href="/satici/giris" className={col}>Mağaza girişi</Link></li>
            </ul>
          </div>
        </div>

        <nav aria-label="Tüm kategoriler" className="mt-8">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Kategoriler</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {ALL_CATEGORIES.map((c) => (
              <li key={c.slug}><Link href={`/kategori/${c.slug}`} prefetch={false} className={col}>{c.name}</Link></li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Mağazalar" className="mt-8">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Mağazalar</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {stores.map(({ name, slug }) => (
              <li key={slug}><Link href={`/magaza/${slug}`} prefetch={false} className={col}>{name}</Link></li>
            ))}
            <li><Link href="/magaza" prefetch={false} className={col}>Tüm mağazalar</Link></li>
          </ul>
        </nav>

        <div className="border-t border-slate-200 mt-8 pt-5 text-[12px] text-slate-500 space-y-1">
          <p>&copy; {new Date().getFullYear()} Piinti. Fiyatlar mağazaların ürün listelerinden alınır; son fiyatı mağazanın sitesinde kontrol et.</p>
          {/* Amazon Gelir Ortaklığı sözleşmesinin istediği beyan: ayrı ve açık cümle kalsın, başka programlarla birleştirme. */}
          <p className="text-slate-700">Piinti&apos;de Amazon.com.tr ortaklık linkleri paylaşılır. Bir Amazon Gelir Ortağı olarak, uygun satın alımlardan kazanç elde ediyoruz.</p>
          <p>Bazı başka mağaza linkleri de ortaklık (affiliate) linkidir; o linklerden yapılan alışverişlerden komisyon kazanabiliriz. Bu sana ek bir maliyet getirmez.</p>
        </div>
      </div>
    </footer>
  );
}
