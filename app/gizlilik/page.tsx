import { Metadata } from 'next';
import StaticPage from '@/app/components/StaticPage';

export const metadata: Metadata = {
  title: 'Gizlilik ve Çerez Politikası',
  description: 'Piinti Gizlilik ve Çerez Politikası metni.',
};

export default function Gizlilik() {
  return (
    <StaticPage title="Gizlilik ve çerez politikası" description="Son Güncelleme Tarihi: 21 Haziran 2026">
      <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-6">
<div className="text-[15px] text-slate-700 leading-relaxed [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-900 [&_ul]:list-disc [&_ul]:pl-5">
            
            <h3 className="mt-6 mb-2">1. Veri Sorumlusunun Kimliği</h3>
            <p className="mb-4">
              6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca, web sitemizi (piinti.com) ziyaret ettiğinizde işlenen kişisel verileriniz bakımından veri sorumlusu <strong>Piinti Platformu</strong>'dur.
              <br />
              <strong>İletişim:</strong> piinti.destek@gmail.com
            </p>

            <h3 className="mt-6 mb-2">2. Hangi Verileri Topluyoruz ve Hangi Amaçla Kullanıyoruz?</h3>
            <p className="mb-4">
              Piinti, genel kullanımı sırasında kullanıcılardan doğrudan isim, T.C. kimlik numarası veya kredi kartı gibi hassas kişisel veriler talep etmez. Ancak siteyi kullanımınızı iyileştirmek amacıyla tarayıcı ve cihaz bilgileriniz, IP adresiniz, sitede geçirdiğiniz süre ve tıklama verileriniz anonim olarak toplanabilir. Bu veriler:
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Web sitemizin performansını ölçmek ve kullanıcı deneyimini (UX) geliştirmek,</li>
              <li>Platform üzerindeki hataları tespit etmek ve gidermek,</li>
              <li>Hangi ürün/kategorilerin daha çok ilgi gördüğünü analiz etmek amacıyla işlenmektedir.</li>
            </ul>

            <h3 className="mt-6 mb-2">3. Çerez (Cookie) Kullanımı ve Kategorileri</h3>
            <p className="mb-4">
              Sitemizde size daha iyi hizmet verebilmek için çerezler kullanılmaktadır. Çerezler 3 ana kategoriye ayrılmaktadır:
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li><strong>Zorunlu Çerezler:</strong> Sitenin temel işlevlerini (örn. oturum yönetimi, güvenlik) yerine getirebilmesi için kesinlikle gerekli olan çerezlerdir. Onayınıza tabi değildir.</li>
              <li><strong>Analitik Çerezler:</strong> Ziyaretçilerin siteyi nasıl kullandığını anlamamızı sağlayan, üçüncü taraf araçlar (örn. Google Analytics) aracılığıyla toplanan anonim istatistiksel çerezlerdir.</li>
              <li><strong>Reklam ve Pazarlama Çerezleri:</strong> Kullanıcıların ilgi alanlarına göre özelleştirilmiş içerik ve reklam sunmak amacıyla kullanılan çerezlerdir (Google Ads vb.).</li>
            </ul>
            <p className="mb-4">
              Çerez tercihlerinizi dilediğiniz zaman tarayıcı ayarlarınızdan değiştirebilir veya silebilirsiniz. Zorunlu çerezlerin kapatılması sitenin çalışmasını aksatabilir.
            </p>

            <h3 className="mt-6 mb-2">4. İlgili Kişi Hakları (KVKK Madde 11)</h3>
            <p className="mb-4">
              KVKK'nın 11. maddesi uyarınca, veri sorumlusuna başvurarak kendinizle ilgili;
            </p>
            <ul className="list-disc pl-6 mb-6 space-y-2">
              <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
              <li>İşlenmişse buna ilişkin bilgi talep etme,</li>
              <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
              <li>Yurt içinde veya yurt dışında aktarıldığı 3. kişileri bilme,</li>
              <li>Eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
              <li>KVKK 7. maddede öngörülen şartlar çerçevesinde silinmesini/yok edilmesini isteme haklarına sahipsiniz.</li>
            </ul>
            <p className="mb-4">
              Bu haklarınızı kullanmak için <strong>piinti.destek@gmail.com</strong> adresi üzerinden bizimle iletişime geçebilirsiniz. Talepleriniz en geç 30 gün içinde ücretsiz olarak sonuçlandırılacaktır.
            </p>

            <h3 className="mt-6 mb-2">5. Satış Ortaklığı (Affiliate) Programları ve Üçüncü Taraf Bağlantıları</h3>
            <p className="mb-4">
              Piinti, <strong>Amazon Associates</strong> ve diğer satış ortaklığı (affiliate) programlarının bir katılımcısıdır. Sitemizdeki ürün yönlendirme bağlantılarına tıkladığınızda, ilgili üçüncü taraf siteye yönlendirilirsiniz. Yönlendirildiğiniz sitelerin kendi gizlilik ve çerez politikaları geçerlidir. Satın alma işlemleriniz, ödeme bilgileriniz veya kargo adresiniz Piinti tarafından <strong>asla görülmez, kaydedilmez ve işlenmez</strong>.
            </p>

          </div>
      </section>
    </StaticPage>
  );
}
