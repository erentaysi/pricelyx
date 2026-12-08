# Piinti yol haritası: Aralık 2026 – Haziran 2027

9 Aralık 2026'da hazırlandı. Önceki plan: `docs/YOL-HARITASI-2026-12.md` (2 Aralık). Oradaki hedef olan
"3 ve daha fazla mağazada 100 ürün" aşıldı: 221 ürün.

## Bugünkü durum (9 Aralık 2026, canlı veritabanı)

| Ölçüt | Değer | 2 Aralık |
|---|---|---|
| Son 30 günde güncellenmiş, mağaza linkli fiyatı olan ürün | 98.469 | ~10.300 |
| 2+ mağazada karşılaştırılabilen ürün | 5.014 | 400 |
| 3+ mağazada ürün | 221 | 5 |
| Mağaza (vendor) | 46 | — |
| Teknik özellik tablosu dolu ürün | 37 (100 binden fazla üründe) | — |
| Gerçek kaynaklı puanı olan ürün | 721 | — |
| Fiyat alarmı | 19 aktif, e-posta çalışıyor | kapalı |
| Blog | 11 kaliteli yazı + her pazartesi otomatik yazı | 0 |
| Kayıtlı mağaza tıklaması (toplam) | 788 | — |

**En büyük zayıflık artık fiyat değil; karşılaştırma derinliği ve trafik.** 98 bin ürünün yalnız %5'i birden fazla
mağazada. Kullanıcı Piinti'ye "hangi mağaza ucuz" diye gelir; tek mağazalı ürün sayfası ona bunu söyleyemez.

## Ana hedefler (Haziran 2027)

1. **Karşılaştırma:** 2+ mağazada 20.000 ürün, 3+ mağazada 2.000 ürün.
2. **Trafik:** Google'dan günlük 1.000 ziyaret (Search Console'dan ölçülecek).
3. **Gelir:** Ayda 3.000 mağaza tıklaması; ortaklık (ReklamAction, Amazon) komisyonu ilk kez düzenli.
4. **Güven:** Sitedeki her sayı doğrulanabilir; uydurma veri sıfır (bugünkü kural sürüyor).

---

## 1. Veri ve karşılaştırma (en önemli)

| # | İş | Neden | Kim | Süre |
|---|---|---|---|---|
| 1.1 | **Tek mağazalı ürünleri eşleştirme:** aynı ürünü barkodla, barkod yoksa "marka + model kodu" ile diğer mağazalarda bulup birleştirme. Önce sneaker/spor (model kodları net: 40259602, VN000D7QBA21), sonra elektronik. | 98 binin %95'i tek mağazada; en hızlı kazanım | Claude | 1–2 hafta |
| 1.2 | **Yanlış eşleşme denetimi:** mağazalar arası fark %100'ü geçen ürünleri (ör. bir robot süpürgede %378) otomatik işaretleyip ayırma. Aksesuar ile ana ürün karışıyor. | Güven: yanlış "fark" gösterirsek kullanıcı kaçar | Claude | 2–3 gün |
| 1.3 | **Yeni ortaklık feed'leri:** ReklamAction'da başka mağazalara başvuru (elektronik ve ev ağırlıklı). MediaMarkt için ReklamAction akışı ya da doğrudan izin yazısı (`docs/magaza-basvuru-metni.md`). | Engellemeyi dolanmadan elektronik kapsamı | Sahibi başvurur, Claude bağlar | Sürekli |
| 1.4 | **Teknik özellik tablosu:** mağaza sayfalarındaki schema.org verisinden ve feed'lerden özellik (ekran, RAM, kapasite, watt) çekme. Uydurma yok, kaynağı olmayan özellik boş kalır. | Filtreleme ve SEO için şart; şu an 37 üründe var | Claude | 1 hafta |
| 1.5 | **Trendyol/Hepsiburada tazeleme sıklığı:** Apify şu an ayda 2 kez. Ücretli plana geçilirse (~30 $/ay) haftalık. | Pazar yeri fiyatları en çok bakılan fiyatlar | Sahibi karar verir | — |
| 1.6 | **Amazon fiyatları:** PA-API anahtarı gelince (3 satış şartı) Amazon fiyatlarını açma. | Elektronikte en büyük mağazalardan biri | Sahibi (18 Ara son gün) | — |

## 2. Ürün ve arayüz

| # | İş | Neden | Kim |
|---|---|---|---|
| 2.1 | **Varyant seçici:** birleşik üründe beden/renk/hafıza seçenekleri ve her seçeneğin fiyatı. | Akakçe'de var; sneaker ve telefonda kullanıcı bunu arıyor | Claude |
| 2.2 | **Filtreler:** kategori sayfasında fiyat aralığı, marka, mağaza sayısı, "yalnız 2+ mağazada olanlar" ve teknik özellik filtreleri (1.4'ten sonra). | Uzun listede doğru ürüne inmek | Claude |
| 2.3 | **Arama kalitesi:** yazım hatası toleransı ("filips" → Philips), model kodu araması, Türkçe karakter eşleşmesi, arama önerileri. Aranan kelimeleri (kişisel veri olmadan) kaydetme. | "En çok aranan" yazısı ve neyin eksik olduğunu görmek için de gerekli | Claude |
| 2.4 | **Kartta "Alarm kur":** liste ve kartlardan tek tıkla fiyat alarmı. | Geri dönen kullanıcı | Claude |
| 2.5 | **Karşılaştır:** 2–4 ürünü yan yana koyma (özellik + en ucuz mağaza). | Laptop, süpürge, kulaklık kararlarında | Claude (1.4'ten sonra) |
| 2.6 | **Kargo dahil fiyat:** feed'de kargo bilgisi olan mağazalarda "kargo dahil en ucuz". | Gerçek ödeme tutarı | Claude |
| 2.7 | **Hız:** veritabanı Seul'de, kullanıcılar Türkiye'de; her istek uzun yoldan gidiyor. Frankfurt'ta yeni Supabase projesine taşıma. | Sayfa açılışı ve Google sıralaması | Birlikte, planlı bir gece (sahibinin onayıyla) |

## 3. Trafik (SEO ve içerik)

| # | İş | Neden | Kim |
|---|---|---|---|
| 3.1 | **Search Console takibi:** hangi sayfa hangi aramada kaçıncı sırada; 8–20. sıradakileri öne itme. | Ölçmeden büyütmek tahmin olur | Sahibi erişim verir, Claude raporlar |
| 3.2 | **Haftada 1–2 rehber yazı:** `docs/blog-icerik-plani.md` takvimi + bu hafta yazılan 6 yazı. Her yazı gerçek veriye ve ürün linklerine dayanır. | Uzun vadeli Google trafiği | Claude |
| 3.3 | **Aylık veri raporu:** "Aralık'ta en çok ucuzlayan kategoriler", "mağazalar arası fark raporu" gibi yalnızca bizde olan veriyle yazılar. Basına ve forumlara (Technopat, DonanımHaber, Ekşi) kaynak olarak gönderilebilir. | Link ve marka bilinirliği | Claude yazar, sahibi paylaşır |
| 3.4 | **Kategori + marka sayfalarına içerik:** en çok ürünü olan 50 kategori/marka sayfasına kısa, gerçek bilgili açıklama ve SSS. | İnce sayfalar sıralanmıyor | Claude |
| 3.5 | **Yapısal veri kontrolü:** ürün sayfalarında Product + AggregateOffer (en düşük/en yüksek fiyat, mağaza sayısı), rehberlerde ItemList. Google Rich Results testiyle doğrulama. | Arama sonucunda fiyat görünmesi | Claude |
| 3.6 | **"En ucuz X" sayfalarını çoğaltma:** 15 konudan 50'ye; yalnız 2+ mağazada yeterli ürünü olan konular. | Ticari aramalar | Claude |

## 4. Sosyal medya ve geri dönen kullanıcı

| # | İş | Neden | Kim |
|---|---|---|---|
| 4.1 | **Instagram:** Meta hesabının kısıtlaması kalkınca İşletme hesabı + Facebook Sayfası bağlantısı; Reels otomatik paylaşım hazır bekliyor. | Hazır video hattı | Sahibi (Meta) |
| 4.2 | **Telegram kanalı:** günlük fırsatlar zaten gidiyor; site içinde kanal tanıtımı ve abone sayısı takibi. | Ücretsiz geri dönüş kanalı | Claude |
| 4.3 | **Haftalık e-posta bülteni:** pazartesi yazısının e-posta hali (isteyene, tek tıkla çıkış). Resend zaten kurulu. | Sadık kullanıcı | Claude (KVKK metniyle) |
| 4.4 | **Tarayıcı bildirimi:** fiyat alarmı için e-postaya ek olarak. | Daha hızlı haber | Sonra |

## 5. Gelir

| # | İş | Kim |
|---|---|---|
| 5.1 | Tüm mağaza linklerinin ortaklık linki olduğunu denetleme (ortaklığı olan mağazalarda). | Claude |
| 5.2 | Tıklama → mağaza → komisyon raporu (ReklamAction panelinden aylık). | Sahibi + Claude |
| 5.3 | Amazon 18 Aralık: 3 satış şartı. Olmazsa hesap kapanır, sonra yeniden başvurulur; site etkilenmez. | Sahibi |
| 5.4 | Mağazalara "öne çıkan mağaza" teklifi yalnızca trafik oluştuktan sonra; karşılaştırma sırası asla satılmaz (güven). | Sonra |

## 6. Güven ve güvenlik

| # | İş | Kim |
|---|---|---|
| 6.1 | "Fiyatlar nasıl toplanır" sayfası: hangi mağaza, ne sıklıkla, nasıl eşleştiriyoruz. | Claude |
| 6.2 | Yanlış fiyat bildir düğmesi (ürün sayfasında) → admin paneline düşer. | Claude |
| 6.3 | Hata izleme: cron ve senkron hatalarında sahibine Telegram uyarısı (bu hafta Philips marka sayfası gibi bir sorun saatlerce fark edilmedi). | Claude |
| 6.4 | Supabase güvenlik uyarılarının (advisors) aylık kontrolü. | Claude |

---

## 1.2 için ilk bulgular (9 Aralık)

2+ mağazalı 5.014 üründen 84'ünde en pahalı mağaza en ucuzun 2 katından fazla, 20'sinde 3 katından fazla.
Anasayfadaki "mağazalar arası fark" listesi %50'nin üstünü zaten göstermiyor, yani bu ürünler sitede iddia olarak
görünmüyor; ama ürün sayfasında yan yana duruyorlar. Üç ayrı neden var:

- **Saçma fiyat:** Koçtaş'ta pazar yeri satıcısının 5 ürünü 1–2 milyon TL (nevresim takımı 2.014.755 TL).
  Çözüm: aynı üründeki diğer mağazaların 10 katından pahalı fiyatları hiç yazmamak.
- **Farklı ürün birleşmiş:** Nascita cımbız / kirpik kıvırıcı / kağıt törpü; tekli ve "2'li paket" deodorant;
  Hepsiburada'da "tüm modeller için aksesuar seti" ile buharlı temizlik makinesi. Çözüm: başlıkta paket adedi,
  "aksesuar/yedek parça/uyumlu" ve ürün türü farklıysa birleştirmeyi geri alma (yedekli, sahibinin onayıyla).
- **Gerçek ama şüpheli fark:** aynı Dreame robot süpürge Trendyol'da 13.499, Hepsiburada'da 64.599 TL.
  Böyle farklarda ürün sayfasında "Fiyatlar arasında büyük fark var, mağazada kontrol edin" notu.

## Sıra (önümüzdeki 4 hafta)

1. **Hafta 1:** 1.2 yanlış eşleşme denetimi → 1.1 sneaker/spor model kodu eşleştirme → 6.3 hata uyarısı.
2. **Hafta 2:** 1.1 elektronik eşleştirme → 3.5 yapısal veri → 2 rehber yazı.
3. **Hafta 3:** 1.4 teknik özellikler → 2.2 filtreler → 3.3 ilk aylık veri raporu (Aralık).
4. **Hafta 4:** 2.3 arama kalitesi ve arama kaydı → 2.1 varyant seçici → 2 rehber yazı.

## Sahibinden beklenenler (tek tek, sırayla)

1. Amazon: 18 Aralık'a kadar 3 satış (kendi çevrenden gerçek alışverişlerle).
2. Search Console: Claude'a rapor okuma imkânı (ya da haftada bir ekran görüntüsü).
3. ReklamAction: elektronik/ev mağazalarına başvuru.
4. Meta hesabı açılınca Instagram bağlantısı.
5. Apify ücretli plan kararı (TY/HB haftalık tazeleme).
