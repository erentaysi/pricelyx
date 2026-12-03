// Piinti - Türkiye'nin Akıllı Fiyat Karşılaştırma Motoru (Redeploy Trigger)
import type { Metadata, Viewport } from "next";
import "./globals.css";
import Link from 'next/link';
import Image from 'next/image';
import { 
  Info, 
  Phone, 
  Briefcase, 
  HelpCircle, 
  FileText, 
  ShieldCheck, 
  Mail,
  MapPin,
  Instagram,
  Twitter,
  Linkedin,
  Facebook,
  BookOpen,
  Store
} from 'lucide-react';
import Navbar from './components/Navbar';
import GoogleAnalytics from './components/GoogleAnalytics';
import ServiceWorkerRegister from './components/ServiceWorkerRegister';
import { Suspense } from 'react';
import { SITE_URL } from '@/lib/routes';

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
      </body>
    </html>
  );
}


function Footer() {
  return (
    <footer className="bg-slate-900 text-white pt-20 pb-10">
        <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-4 gap-12 mb-16">
                <div className="col-span-1 md:col-span-1">
                    <Link href="/" className="inline-block mb-6 relative w-[140px] h-[45px]">
                      <Image 
                        src="/logo.png" 
                        alt="Piinti Logo" 
                        fill 
                        className="object-contain filter brightness-0 invert opacity-90"
                      />
                    </Link>
                    <p className="text-slate-300 text-sm leading-relaxed mb-8">
                      Piinti, farklı mağazalardaki fiyatları ve fiyat geçmişini bir arada göstererek alışveriş kararınızı kolaylaştırır.
                    </p>
                    <div className="flex gap-4">
                        <a href="#" aria-label="Twitter" className="w-10 h-10 rounded-full border border-slate-700 flex items-center justify-center hover:bg-white hover:text-slate-900 transition-all duration-300"><Twitter className="w-4 h-4" /></a>
                        <a href="#" aria-label="Instagram" className="w-10 h-10 rounded-full border border-slate-700 flex items-center justify-center hover:bg-white hover:text-slate-900 transition-all duration-300"><Instagram className="w-4 h-4" /></a>
                        <a href="#" aria-label="Linkedin" className="w-10 h-10 rounded-full border border-slate-700 flex items-center justify-center hover:bg-white hover:text-slate-900 transition-all duration-300"><Linkedin className="w-4 h-4" /></a>
                    </div>
                </div>
                
                <div>
                    <h4 className="font-bold mb-6 text-white text-lg tracking-tight">Hızlı Linkler</h4>
                    <ul className="space-y-4">
                        <li><Link href="/hakkimizda" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><Info className="w-4 h-4" /> Hakkımızda</Link></li>
                        <li><Link href="/iletisim" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><Mail className="w-4 h-4" /> İletişim</Link></li>
                        <li><Link href="/kariyer" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><Briefcase className="w-4 h-4" /> Kariyer</Link></li>
                        <li><Link href="/blog" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><BookOpen className="w-4 h-4" /> Rehber & Blog</Link></li>
                        <li className="pt-2"><Link href="/satici/basvuru" className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-3 text-sm font-bold underline-offset-4 hover:underline"><Store className="w-4 h-4" /> Mağaza Açın</Link></li>
                        <li><Link href="/satici/giris" className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-3 text-sm font-bold underline-offset-4 hover:underline"><Store className="w-4 h-4" /> Mağaza Girişi</Link></li>
                    </ul>
                </div>
                
                <div>
                    <h4 className="font-bold mb-6 text-white text-lg tracking-tight">Yardım & Destek</h4>
                    <ul className="space-y-4">
                        <li><Link href="/sss" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><HelpCircle className="w-4 h-4" /> SSS</Link></li>
                        <li><Link href="/sartlar" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><FileText className="w-4 h-4" /> Kullanım Koşulları</Link></li>
                        <li><Link href="/gizlilik" className="text-slate-300 hover:text-white transition-colors flex items-center gap-3 text-sm underline-offset-4 hover:underline"><ShieldCheck className="w-4 h-4" /> Gizlilik Politikası</Link></li>
                    </ul>
                </div>

                <div>
                    <h4 className="font-bold mb-6 text-white text-lg tracking-tight">Merkez Ofis</h4>
                    <ul className="space-y-4">
                        <li className="text-slate-300 flex items-start gap-3 text-sm">
                          <MapPin className="w-5 h-5 shrink-0 text-primary" />
                          <span>Levent, Büyükdere Cd. No:199, 34394 Şişli/İstanbul</span>
                        </li>
                        <li className="text-slate-300 flex items-center gap-3 text-sm">
                          <Phone className="w-5 h-5 shrink-0 text-primary" />
                          <span>+90 212 999 88 77</span>
                        </li>
                    </ul>
                </div>
            </div>
            
            <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex flex-col gap-1">
                  <p className="text-slate-500 text-xs font-medium uppercase tracking-widest">&copy; 2026 Piinti - Engineered for Excellence</p>
                  <p className="text-slate-600 text-[10px] uppercase tracking-wider">
                    Amazon Associates ve diğer affiliate programları katılımcısı olarak, nitelikli satın alımlardan komisyon kazanabiliriz.
                  </p>
                </div>
                <div className="flex gap-6">
                  <span className="text-[10px] text-slate-600 font-bold tracking-tighter uppercase border border-slate-700 px-2 py-1 rounded">SSL Secure</span>
                  <span className="text-[10px] text-slate-600 font-bold tracking-tighter uppercase border border-slate-700 px-2 py-1 rounded">256-Bit Cryptography</span>
                </div>
            </div>
        </div>
   </footer>
  )
}
