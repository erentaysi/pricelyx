import { Metadata } from 'next';
import { ChevronDown } from 'lucide-react';
import StaticPage, { Card, ContactLinks } from '@/app/components/StaticPage';

export const metadata: Metadata = {
  title: 'Sıkça Sorulan Sorular',
  description: 'Piinti hakkında en çok sorulan sorular ve cevapları.',
};

const faqs = [
  {
    q: "Piinti nedir ve nasıl çalışır?",
    a: "Piinti, aynı ürünün farklı mağazalardaki fiyatlarını ve fiyat geçmişini tek sayfada gösteren bir fiyat karşılaştırma sitesidir. Amacımız, aynı ürünü en ucuza nereden alabileceğinizi kolayca görmenizi sağlamaktır."
  },
  {
    q: "Piinti'den doğrudan alışveriş yapabilir miyim?",
    a: "Hayır. Piinti bir pazar yeri veya satıcı değildir. Bulduğunuz ürünün yanındaki 'Mağazaya Git' butonuna tıkladığınızda, güvenli alışveriş yapabilmeniz için ilgili satıcının resmi sitesine yönlendirilirsiniz."
  },
  {
    q: "Piinti'yi kullanmak ücretli mi?",
    a: "Kesinlikle hayır. Piinti'nin fiyat karşılaştırma dahil tüm özellikleri kullanıcılar için ücretsizdir."
  },
  {
    q: "Fiyatlar ne sıklıkla güncellenir?",
    a: "Fiyatlar mağazalardan düzenli aralıklarla alınır ve her fiyatın yanında son güncellenme zamanı yazar. Ancak e-ticaret siteleri saniyeler içinde fiyat değiştirebildiği için, nihai ve en doğru fiyat her zaman satıcının ödeme sayfasında gördüğünüz fiyattır."
  },
  {
    q: "Hangi mağazaların fiyatlarını gösteriyorsunuz?",
    a: "Ürün listelerini paylaşan ya da fiyatları sitesinde açıkça yayınlanan Türkiye'deki mağazaların fiyatlarını gösteriyoruz. Bir ürünü hangi mağazaların sattığını o ürünün sayfasındaki fiyat listesinde görebilirsiniz. Mağaza sayısı arttıkça liste genişliyor."
  },
  {
    q: "Piinti bu hizmetten nasıl para kazanıyor?",
    a: "Platformumuzu ücretsiz tutabilmek için satış ortaklığı (affiliate) modeliyle çalışıyoruz. Piinti üzerinden giderek yaptığınız alışverişlerden küçük bir komisyon alırız. Bu komisyon satıcı tarafından ödenir ve sizin ödeyeceğiniz tutarı kesinlikle etkilemez."
  },
  {
    q: "Aldığım bir ürünü iade etmek istersem ne yapmalıyım?",
    a: "Ürünü Piinti'den değil, yönlendirildiğiniz mağazadan satın aldığınız için iade, değişim ve garanti süreçlerinin tamamı o mağazanın kendi politikalarına tabidir. İlgili mağazanın müşteri hizmetleri ile iletişime geçmelisiniz."
  },
  {
    q: "Kupon kodları ve 'Fiyatı Düşenler' nasıl çalışır?",
    a: "Sistemimiz ürünlerin geçmiş fiyatlarını takip eder. Bir ürünün fiyatı aynı mağazada son günlerde gerçekten düştüyse 'Fiyatı düşenler' listesine girer. Mağazaların paylaştığı geçerli kupon kodları varsa Kampanyalar sayfasında gösterilir."
  }
];

export default function SSS() {
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  return (
    <StaticPage title="Sıkça sorulan sorular" description="Piinti'nin nasıl çalıştığı, fiyatların nereden geldiği ve nasıl para kazandığımız." crumb="SSS">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, '\\u003c') }} />
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {faqs.map((faq, idx) => (
          <details key={idx} className="group" open={idx === 0}>
            <summary className="flex items-center justify-between gap-3 cursor-pointer list-none px-4 md:px-5 py-4 font-semibold text-slate-900 hover:text-primary [&::-webkit-details-marker]:hidden">
              {faq.q}
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-4 md:px-5 pb-4 -mt-1 text-[15px] text-slate-700 leading-relaxed">{faq.a}</p>
          </details>
        ))}
      </div>
      <Card title="Başka sorunuz mu var?">
        <p>Cevabı bulamadıysanız bize yazın.</p>
        <ContactLinks />
      </Card>
    </StaticPage>
  );
}
