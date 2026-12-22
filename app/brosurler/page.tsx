import { ChevronDown, ExternalLink } from 'lucide-react';
import { ListingHeader } from '@/app/components/Listing';
import { generateSeoMetadata } from '@/lib/seo';
import { fetchSecureText } from '@/lib/xml-security';
import { parseBim, parseSok, type Brochure } from '@/lib/brochures/parse';

export const metadata = generateSeoMetadata({
  title: 'Market Broşürleri: BİM, A101, ŞOK, Migros Aktüel',
  description: 'BİM, A101, ŞOK, Migros, Hakmar Express ve Bizim Toptan broşürlerinin resmî sayfaları tek yerde. BİM ve ŞOK broşürleri tarihleriyle listelenir.',
  path: '/brosurler',
});

export const revalidate = 10800; // 3 saat: günde en çok 8 okuma
export const maxDuration = 30;

interface Market { name: string; url: string; note: string; button: string; source?: string; parse?: (html: string) => Brochure[] }

// Yalnız marketin kendi sayfasına link verilir; broşür görseli yazılı izin olmadan gösterilmez.
// A101 otomatik okumayı kapatmış (403): yalnız link.
const MARKETS: Market[] = [
  { name: 'BİM', url: 'https://www.bim.com.tr/Categories/680/afisler.aspx', note: 'Aktüel ve indirim afişleri', button: 'Tüm afişler', source: 'https://www.bim.com.tr/Categories/680/afisler.aspx', parse: parseBim },
  { name: 'ŞOK', url: 'https://kurumsal.sokmarket.com.tr/tr/firsatlar', note: 'Haftanın fırsatları (PDF)', button: 'Tüm fırsatlar', source: 'https://kurumsal.sokmarket.com.tr/tr/firsatlar', parse: parseSok },
  { name: 'A101', url: 'https://www.a101.com.tr/afisler', note: 'Haftalık afişler ve aktüel ürünler', button: 'Afişleri aç' },
  { name: 'Migros', url: 'https://www.migros.com.tr/migroskop-urunleri-dt-3', note: 'Migroskop indirimleri', button: "Migroskop'u aç" },
  { name: 'Hakmar Express', url: 'https://hakmarexpress.com.tr/kataloglar', note: 'Salı ve perşembe aktüel katalogları', button: 'Katalogları aç' },
  { name: 'Bizim Toptan', url: 'https://www.bizimtoptan.com.tr/s/katalog', note: 'Haftalık indirim kataloğu', button: 'Katalogları aç' },
];

async function readBrochures(m: Market): Promise<Brochure[]> {
  if (!m.source || !m.parse) return [];
  try {
    const html = await Promise.race([
      fetchSecureText(m.source),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('12 sn içinde yanıt yok')), 12_000)),
    ]);
    const list = m.parse(html);
    if (!list.length) console.error(`[brosurler] ${m.name}: sayfada güncel broşür bulunamadı`);
    return list;
  } catch (e: any) {
    console.error(`[brosurler] ${m.name} okunamadı: ${e?.message || e}`);
    return []; // liste okunamazsa resmî sayfanın linki kalır
  }
}

const VISIBLE = 5;

function Rows({ items }: { items: Brochure[] }) {
  return (
    <ul className="border-t border-slate-100 divide-y divide-slate-100">
      {items.map((b) => (
        <li key={b.url}>
          <a href={b.url} target="_blank" rel="noopener noreferrer" className="min-h-12 px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900">{b.date}</span>
              <span className="block text-xs text-slate-500">{b.title}</span>
            </span>
            <span className="shrink-0 flex items-center gap-2 text-slate-400">
              {b.upcoming && <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">Yakında</span>}
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default async function Brosurler() {
  const lists = await Promise.all(MARKETS.map(readBrochures));
  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <ListingHeader
        crumbs={[{ name: 'Ana Sayfa', href: '/' }, { name: 'Market Broşürleri' }]}
        title="Market broşürleri"
        description="Marketlerin güncel broşürleri tek sayfada. Linkler marketin kendi sitesini açar; fiyatlar ve stok mağazaya göre değişebilir."
      />
      <div className="container mx-auto px-4 pt-4 md:columns-2 gap-4">
        {MARKETS.map((m, i) => (
          <section key={m.name} aria-label={`${m.name} broşürleri`} className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-4 break-inside-avoid">
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900">{m.name}</h2>
                <p className="text-[13px] text-slate-500">{m.note}</p>
              </div>
              <a href={m.url} target="_blank" rel="noopener noreferrer" className="shrink-0 h-11 px-4 inline-flex items-center gap-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors">
                {m.button} <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
            {lists[i].length > 0 && <Rows items={lists[i].slice(0, VISIBLE)} />}
            {lists[i].length > VISIBLE && (
              <details className="group border-t border-slate-100">
                <summary className="min-h-12 px-4 flex items-center gap-1.5 text-sm font-semibold text-primary cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-slate-50">
                  {lists[i].length - VISIBLE} broşür daha <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <Rows items={lists[i].slice(VISIBLE)} />
              </details>
            )}
          </section>
        ))}
      </div>
      <p className="container mx-auto px-4 text-[13px] text-slate-500">
        Piinti bu marketlerin resmî sitesi değildir. Broşürler marketlere aittir ve kendi sitelerinde açılır.
      </p>
    </main>
  );
}
