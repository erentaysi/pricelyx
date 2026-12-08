import type { Metadata } from 'next';
import Link from 'next/link';
import StaticPage, { Card, ContactLinks } from '@/app/components/StaticPage';

export const metadata: Metadata = {
  title: 'İletişim',
  description: 'Piinti ile iletişime geçin: e-posta, Instagram ve Telegram üzerinden bize ulaşabilirsiniz.',
};

export default function Iletisim() {
  return (
    <StaticPage title="İletişim" description="Soru, öneri ya da hatalı bir fiyat bildirimi için bize mesaj atın.">
      <Card title="Bize yazın">
        <p>E-posta, Instagram ya da Telegram'dan yazabilirsiniz.</p>
        <ContactLinks />
      </Card>
      <Card title="Hatalı fiyat mı gördünüz?">
        <p>
          Ürün sayfasının linkini ve mağazada gördüğünüz fiyatı gönderin; kontrol edip düzeltiriz. Fiyatlar mağazalardan
          otomatik alındığı için arada kısa süreli farklar olabilir.
        </p>
      </Card>
      <Card title="Mağaza misiniz?">
        <p>
          Ürünlerinizin Piinti&apos;de listelenmesi için <Link href="/satici/basvuru" className="text-primary font-semibold hover:underline">mağaza başvurusu</Link> yapabilirsiniz.
        </p>
      </Card>
    </StaticPage>
  );
}
