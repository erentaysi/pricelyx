import { ListingHeader } from './Listing';
import { Instagram, Send, Mail } from 'lucide-react';
import { SUPPORT_EMAIL } from '@/lib/contact';

/** Sabit sayfaların (hakkımızda, iletişim, SSS...) ortak çerçevesi: başlık + dar beyaz içerik alanı. */
export default function StaticPage({ title, description, crumb, children }: {
  title: string;
  description?: string;
  crumb?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <ListingHeader crumbs={[{ name: 'Ana Sayfa', href: '/' }, { name: crumb || title }]} title={title} description={description} />
      <div className="container mx-auto px-4 pt-4 max-w-3xl space-y-4">{children}</div>
    </main>
  );
}

export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-6">
      {title && <h2 className="text-base md:text-lg font-bold text-slate-900 mb-2">{title}</h2>}
      <div className="text-[15px] text-slate-700 leading-relaxed space-y-3">{children}</div>
    </section>
  );
}

/** Gerçekten kullanılan iletişim kanalları (footer ile aynı): destek e-postası, Instagram, Telegram. */
export function ContactLinks() {
  const cls = 'inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:border-primary hover:text-primary transition-colors';
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`mailto:${SUPPORT_EMAIL}`} className={cls}>
        <Mail className="w-4 h-4" aria-hidden="true" /> {SUPPORT_EMAIL}
      </a>
      <a href="https://www.instagram.com/piinti.tr" target="_blank" rel="noopener noreferrer" className={cls}>
        <Instagram className="w-4 h-4" aria-hidden="true" /> Instagram: @piinti.tr
      </a>
      <a href="https://t.me/piinti" target="_blank" rel="noopener noreferrer" className={cls}>
        <Send className="w-4 h-4" aria-hidden="true" /> Telegram: t.me/piinti
      </a>
    </div>
  );
}
