import { ChevronDown } from 'lucide-react';
import { faqJsonLd, type Faq } from '@/lib/listing-insights';

/** Kategori/marka sayfası SSS: açılır kapanır sorular + FAQPage yapısal verisi. Cevaplar listing_stats'tan. */
export default function ListingFaq({ title, items }: { title: string; items: Faq[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="sss-baslik" className="rounded-xl border border-slate-200 bg-white p-4 md:p-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(items)).replace(/</g, '\\u003c') }} />
      <h2 id="sss-baslik" className="text-base md:text-lg font-bold text-slate-900">{title}</h2>
      <div className="mt-2 divide-y divide-slate-200">
        {items.map((f, i) => (
          <details key={i} className="group py-3" open={i === 0}>
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-[15px] font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
              <h3 className="font-semibold">{f.q}</h3>
              <ChevronDown className="mt-0.5 h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
