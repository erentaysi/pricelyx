import type { Metadata } from 'next';
import StaticPage, { Card, ContactLinks } from '@/app/components/StaticPage';

// Açık pozisyon yok: ince sayfa indekslenmesin.
export const metadata: Metadata = {
  title: 'Kariyer',
  robots: { index: false, follow: true },
};

export default function Kariyer() {
  return (
    <StaticPage title="Kariyer">
      <Card>
        <p>Şu an açık pozisyonumuz yok. Piinti&apos;ye katkı vermek isterseniz bize yazın.</p>
        <ContactLinks />
      </Card>
    </StaticPage>
  );
}
