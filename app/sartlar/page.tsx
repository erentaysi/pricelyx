import { Metadata } from 'next';
import StaticPage from '@/app/components/StaticPage';

export const metadata: Metadata = {
  title: 'Kullanım Koşulları',
  description: 'Piinti Kullanım Koşulları ve Şartlar.',
};

export default function Sartlar() {
  return (
    <StaticPage title="Kullanım koşulları" description="Son Güncelleme Tarihi: 21 Haziran 2026">
      <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-6">
<div className="text-[15px] text-slate-700 leading-relaxed [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-900 [&_ul]:list-disc [&_ul]:pl-5">
            
            <p className="mb-4">
              piinti.com'u ("Site") ziyaret ederek ve kullanarak aşağıdaki Kullanım Koşulları'nı kabul etmiş sayılırsınız.
            </p>

            <h3 className="mt-6 mb-2">1. Hizmetin Kapsamı ve Yaş Sınırı</h3>
            <p className="mb-4">
              Piinti, internet üzerindeki çeşitli e-ticaret platformlarında yer alan ürünlerin fiyatlarını, özelliklerini ve indirimlerini listeleyen ve karşılaştırma imkanı sunan bağımsız bir platformdur. 
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Sitemizi kullanabilmek için <strong>18 yaşını doldurmuş</strong> veya yasal temsilcinizin (veli/vasi) iznini almış olmanız gerekmektedir.</li>
            </ul>

            <h3 className="mt-6 mb-2">2. Fiyat ve Stok Doğruluğu</h3>
            <p className="mb-4">
              Platformumuzda yer alan fiyatlar, stok durumları ve indirim oranları satıcı platformlardan otomatik olarak çekilir. Fiyatlar dinamik olarak değiştiği için, Piinti'de gördüğünüz bir fiyat ile satıcının sitesindeki nihai fiyat arasında anlık gecikmelerden kaynaklanan farklar olabilir. Her zaman, yönlendirildiğiniz satıcının ödeme sayfasındaki nihai fiyat geçerlidir.
            </p>

            <h3 className="mt-6 mb-2">3. Satış Ortaklığı (Affiliate) Beyanı</h3>
            <p className="mb-4">
              Sitemizde yer alan "Mağazaya Git" gibi butonlar, gelir ortaklığı (affiliate) linkleri içerebilir. Sitemiz üzerinden ilgili mağazaya giderek yaptığınız alışverişlerden Piinti komisyon geliri elde edebilir. Bu komisyon, <strong>sizin ödeyeceğiniz nihai fiyatı kesinlikle artırmaz.</strong>
            </p>

            <h3 className="mt-6 mb-2">4. Sorumluluk Reddi</h3>
            <p className="mb-4">
              Piinti herhangi bir ürünün doğrudan satıcısı değildir. Satın aldığınız ürünlerin kalitesi, kargolanması, iadesi, garanti süreçleri veya müşteri hizmetleri tamamen ürünü satın aldığınız üçüncü taraf e-ticaret platformunun sorumluluğundadır.
            </p>

            <h3 className="mt-6 mb-2">5. Uyuşmazlık Çözümü ve Yetkili Mahkeme</h3>
            <p className="mb-4">
              İşbu Kullanım Koşulları'nın uygulanmasından veya yorumlanmasından doğabilecek her türlü uyuşmazlığın çözümünde Türk Hukuku uygulanacak olup, <strong>İstanbul Çağlayan (Avrupa) Mahkemeleri ve İcra Daireleri</strong> münhasıran yetkilidir.
            </p>

          </div>
      </section>
    </StaticPage>
  );
}
