# Piinti Blog İçerik Planı (Aralık 2026 – Mart 2027)

Amaç: "X fiyatları", "en ucuz X", "en iyi X 2027" aramalarından trafik alıp okuru kategori, marka ve ürün sayfalarına (fiyat karşılaştırma) geçirmek.
Seçim ölçütü: **Piinti'de ürünü olan** kategori ve markalar (canlı veritabanı, 29.11.2026). Ürünü olmayan kategorilere (Beyaz Eşya, Moda, Petshop… 0 ürün) yazı yazılmaz; kategori sayfası boşsa 404 döner ve yazı dönüşüm getirmez.

Ürün sayıları `products.title ILIKE` ile sayıldı (canonical olmayan varyantlar hariç):

| Konu | Ürün | Öne çıkan markalar |
|---|---|---|
| Bluetooth kulaklık | 802 | Anker, Lenovo, Torima, Havit, QCY |
| Laptop | 567 | Lenovo, Casper, HP, Apple, Asus |
| Dikey süpürge | 265 (+82 şarjlı) | Fantom, Philips, Tefal, Dreame, Bosch |
| Robot süpürge | 214 | Roborock, Electroll, Xiaomi, Dreame |
| Gaming laptop / oyun bilgisayarı | 115 + 47 | Lenovo, Monster, Asus, HP, Casper |
| Oyuncu kulaklığı | 45 | Havit, HyperX, Rampage, Razer |
| Akıllı saat | 34 | Huawei, Xiaomi |
| Tıraş makinesi | 26 | Philips, Braun, Remington |
| Powerbank | 25 | Anker |
| PlayStation | 25 | Sony |
| Blender / kahve makinesi / airfryer | 23 / 19 / 17 | Philips, Arzum, Karaca, Nespresso, Cosori |
| Buharlı ütü | 18 | Philips, Tefal |

## Öncelik 0: Mevcut boş sayfaları doldur (taslaklar hazır)

Bu URL'ler zaten yayında ve görselli ama içerikleri "İçerik buraya gelecek...". Taslaklar `docs/blog-taslaklar/` altında.

| Slug | Hedef arama | Taslak |
|---|---|---|
| robot-supurge-alirken-nelere-dikkat-edilmeli-2026 | robot süpürge alırken nelere dikkat edilmeli, en iyi robot süpürge | ✅ |
| ogrenciler-icin-en-iyi-fiyat-performans-laptoplar | öğrenci laptop, fiyat performans laptop | ✅ |
| 2026-en-iyi-akilli-saatler-karsilastirma | en iyi akıllı saat 2026, akıllı saat fiyatları | ✅ |
| en-ucuz-dikey-sarjli-supurge-fiyatlari | en ucuz dikey süpürge, dikey şarjlı süpürge fiyatları | ✅ (mevcut Onvo içeriğinin yerine) |

## Editoryal takvim (18 yazı, haftada ~1,5)

Yıl notu: Ocak'tan itibaren yayınlanan "en iyi" yazılarında 2027 kullanılır. Aralık'taki yazılar yıl içermez; başlığa yıl Ocak'ta eklenir (slug değişmez).

| # | Hafta | Başlık | Hedef anahtar kelime | Niyet | İç link hedefleri |
|---|---|---|---|---|---|
| 1 | 1–7 Ara | Bluetooth Kulaklık Fiyatları: Bütçeye Göre En İyi Seçenekler | bluetooth kulaklık fiyatları | Ticari | /kategori/elektronik, /marka/anker, /marka/qcy, /marka/havit |
| 2 | 1–7 Ara | Robot Süpürge mi Dikey Süpürge mi? Hangisi Size Uygun | robot süpürge mi dikey süpürge mi | Karşılaştırma | /kategori/supurge-temizlik, /marka/roborock, /marka/dyson |
| 3 | 8–14 Ara | Kasım İndirimleri Bitti: Aralık'ta Hangi Ürünler Ucuzluyor? | aralık indirimleri, yılbaşı indirimi | Haber/ticari | Kategori sayfaları, fiyat geçmişi grafiği olan ürünler |
| 4 | 15–21 Ara | Yılbaşı Hediyesi: 1.000 / 3.000 / 10.000 TL Altı Teknoloji Önerileri | yılbaşı hediyesi teknoloji | Ticari | /kategori/elektronik, /kategori/kisisel-bakim, /kategori/oyun-konsollari |
| 5 | 22–28 Ara | En Ucuz Gaming Laptop: Fiyat/Performans Rehberi | en ucuz gaming laptop, oyun bilgisayarı fiyatları | Ticari | /kategori/bilgisayar-laptop, /marka/monster, /marka/lenovo, /marka/casper |
| 6 | 29 Ara–4 Oca | Roborock Robot Süpürge Modelleri ve Fiyatları | roborock robot süpürge fiyatları | Marka | /marka/roborock, /kategori/supurge-temizlik |
| 7 | 5–11 Oca | En İyi Dikey Süpürge 2027: Fantom, Philips, Dyson, Tefal Karşılaştırması | en iyi dikey süpürge 2027 | Karşılaştırma | /marka/fantom, /marka/philips, /marka/dyson, /marka/tefal |
| 8 | 5–11 Oca | Anker Powerbank Fiyatları: Hangi Kapasite Kime Uygun? | anker powerbank fiyatları, en iyi powerbank | Marka | /marka/anker, /kategori/cep-telefonu-aksesuar |
| 9 | 12–18 Oca | En İyi Oyuncu Kulaklığı 2027: 500 TL'den 5.000 TL'ye | en iyi oyuncu kulaklığı | Ticari | /marka/havit, /marka/rampage, /marka/hyperx, /kategori/elektronik |
| 10 | 19–25 Oca | Lenovo Laptop Fiyatları: IdeaPad, ThinkPad, Legion Farkı | lenovo laptop fiyatları | Marka | /marka/lenovo, /kategori/bilgisayar-laptop |
| 11 | 26 Oca–1 Şub | Fiyat Geçmişi Nasıl Okunur? "Sahte İndirim" Nasıl Anlaşılır | sahte indirim nasıl anlaşılır | Bilgi (marka güveni) | Fiyat geçmişi olan ürün sayfaları |
| 12 | 2–8 Şub | En İyi Airfryer 2027: Kapasite ve Watt Rehberi | en iyi airfryer, airfryer fiyatları | Ticari | /kategori/mutfak-aletleri, /marka/philips, /marka/karaca |
| 13 | 9–15 Şub | Sevgililer Günü İçin Teknoloji Hediyeleri | sevgililer günü hediye teknoloji | Mevsimsel | /kategori/elektronik, /kategori/kisisel-bakim |
| 14 | 16–22 Şub | Huawei mi Xiaomi mi? Akıllı Saat Karşılaştırması | huawei akıllı saat, xiaomi akıllı saat | Karşılaştırma | /marka/huawei, /marka/xiaomi |
| 15 | 23 Şub–1 Mar | PlayStation 5 Fiyatı: Nereden Ucuza Alınır? | ps5 fiyat, playstation 5 en ucuz | Ticari | /kategori/oyun-konsollari, /marka/sony |
| 16 | 2–8 Mar | En İyi Erkek Tıraş Makinesi 2027: Philips, Braun, Remington | en iyi tıraş makinesi | Karşılaştırma | /kategori/kisisel-bakim, /marka/philips |
| 17 | 9–15 Mar | Buharlı Ütü mü Buhar Kazanlı Ütü mü? | buharlı ütü fiyatları | Karşılaştırma | /kategori/utu-giysi-bakimi, /marka/philips, /marka/tefal |
| 18 | 16–22 Mar | Anneler Günü Öncesi: Mutfak Aletlerinde En Çok İndirim Görenler | mutfak aletleri indirim | Mevsimsel | /kategori/mutfak-aletleri |

## Her yazı için kontrol listesi

- 1.200+ kelime; ilk 100 kelimede hedef anahtar kelime; H2'ler soru biçiminde ("Hangi … alınır?").
- İçerikte `# ` (H1) kullanma: sayfa başlığı zaten H1. Bölümler `##` ile başlar.
- Sabit fiyat yazma ("5.200 TL"). Fiyat aralığı ve "güncel fiyatlar için" linki ver; fiyat eskidiğinde yazı yanıltıcı olur.
- En az 3 iç link: 1 kategori, 1–2 marka, 1+ ürün (`/urunler/<slug>`). Sayfa ayrıca yazının konusuna göre otomatik ürün/kategori/marka bloğu ekler (`app/blog/_lib/links.ts`).
- Kapak görseli zorunlu (`image_url`, 1200×630 üstü). 35 otomatik yazının hiçbirinde görsel yok.
- `excerpt` 120–160 karakter: meta description olarak kullanılır.
- Ürün özelliklerini üretici sayfasından doğrula; model kodu ve teknik değer uydurma.

## n8n otomasyonu için öneri

Otomatik "fiyatı düştü" yazıları ürün başına bir kez ve yalnızca veri doluysa üretilmeli: ürün adı, eski/yeni fiyat ve slug boşsa kaydetme; aynı ürün için 30 gün içinde ikinci yazı yazma; içeriğe `/urunler/<slug>` linki ekle. Bu yazılar ince olduğu için uzun vadede kategori rehberlerine taşınmalı.
