import { Metadata } from 'next';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import StaticPage, { Card, ContactLinks } from '@/app/components/StaticPage';

export const metadata: Metadata = {
  title: 'Hakkımızda',
  description: 'Piinti aynı ürünün Türkiye’deki mağazalardaki fiyatlarını tek sayfada karşılaştırır. Fiyatları nasıl topladığımızı ve nasıl para kazandığımızı anlatıyoruz.',
};

export const revalidate = 3600;
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

function tl(n: number) {
  return new Intl.NumberFormat('tr-TR').format(n);
}

export default async function Hakkimizda() {
  // Sayılar ana sayfayla aynı yöntemle: tahmini ürün sayısı (tam sayım yoğun saatte 5 sn), linkli fiyatı olan mağazalar.
  const [{ count: productCount }, { data: vendors }] = await Promise.all([
    supabase.from('products').select('*', { count: 'estimated', head: true }).is('canonical_id', null),
    supabase.from('vendors').select('id, product_prices!inner(id)').neq('product_prices.product_url', '').limit(1, { referencedTable: 'product_prices' }),
  ]);
  const vendorCount = (vendors || []).length;

  return (
    <StaticPage
      title="Piinti hakkında"
      description="Aynı ürünün mağazalardaki fiyatlarını tek sayfada gösteriyoruz; en ucuzunu bulup mağazasına gidiyorsunuz."
      crumb="Hakkımızda"
    >
      <Card title="Ne yapıyoruz?">
        <p>
          Piinti bir fiyat karşılaştırma sitesidir. Bir ürünü aradığınızda, o ürünü satan mağazaları ve fiyatlarını
          ucuzdan pahalıya sıralı gösteririz. Satın almak için &quot;Mağazaya git&quot; ile mağazanın kendi sitesine gidersiniz;
          Piinti ürün satmaz, ödeme almaz.
        </p>
        {productCount ? (
          <p>
            Bugün sitede yaklaşık <strong>{tl(Math.floor(productCount / 1000) * 1000)}</strong> ürün ve fiyatı görünen{' '}
            <strong>{vendorCount}</strong> mağaza var.
          </p>
        ) : null}
      </Card>

      <Card title="Fiyatları nasıl topluyoruz?">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Fiyatlar mağazaların kendi sitelerinden ve paylaştıkları ürün listelerinden düzenli aralıklarla alınır.</li>
          <li>Her fiyatın yanında son güncellenme zamanı yazar. 30 günden eski fiyatlar &quot;güncel değil&quot; diye işaretlenir ve en ucuz hesabına girmez.</li>
          <li>Mağazada açılan bir ürün linki olmayan fiyat gösterilmez.</li>
          <li>Mağazalar fiyatı gün içinde değiştirebilir: son fiyat her zaman mağazanın ödeme sayfasındaki fiyattır.</li>
        </ul>
      </Card>

      <Card title="Nasıl para kazanıyoruz?">
        <p>
          Bazı mağaza linkleri satış ortaklığı (affiliate) linkidir: o linkten alışveriş yaparsanız mağaza Piinti&apos;ye küçük bir
          komisyon ödeyebilir. Ödediğiniz fiyat değişmez. Mağazalar fiyat listesinde yalnızca fiyata göre sıralanır; komisyon
          sıralamayı etkilemez.
        </p>
      </Card>

      <Card title="Bize ulaşın">
        <p>Soru, öneri ya da yanlış bir fiyat gördüyseniz bize mesaj atın.</p>
        <ContactLinks />
        <p className="text-sm text-slate-500">
          Mağaza sahibi misiniz? <Link href="/satici/basvuru" className="text-primary font-semibold hover:underline">Mağaza başvurusu</Link>
        </p>
      </Card>
    </StaticPage>
  );
}
