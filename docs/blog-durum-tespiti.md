# Blog Durum Tespiti (29 Kasım 2026)

Kaynak: canlı Supabase `blogs` tablosu (salt okuma). 38 yazı. Kolonlar: `id, title, slug, excerpt, content, image_url, published_at, created_at` (`status`, `updated_at`, `meta_description` yok).

## Özet

| Ölçüt | Sonuç |
|---|---|
| Toplam yazı | 38 |
| Yer tutucu içerik ("İçerik buraya gelecek...", 24 karakter) | 3 (tek "rehber" yazıları) |
| Boş şablonla üretilmiş yazı (ürün adı/fiyat yok: "eski fiyatı TL, yeni fiyatı TL", "[Ürün adı]") | 22 |
| Gerçek ürünü anlatan otomatik yazı | 13 (6 ürün, çoğu çift) |
| Görseli olan yazı | 3/38 (sadece yer tutucu rehberler) |
| İçerikte iç link | 0/38 |
| İçerik uzunluğu | 795–1750 karakter (≈130–280 kelime); hepsi ince |
| İçerikte `# ` başlığı (sayfada ikinci H1) | 34 |
| Çince karakter sızıntısı (以前, 投资, 現在…) | 10 |
| Sabit fiyat yazan yazı ("5200.00 TL") | 12 (Temmuz–Ağustos fiyatları, artık güncel değil) |
| Uydurma bilgi | 1 ("Turkcell'in sunduğu bu kulaklık", Soundpeats C30) |
| Son yayın | 17 Ağustos 2026 (otomasyon o tarihten beri yazı üretmiyor) |

Kaynak: 35 otomatik yazı `n8n-workflow.json` ("Piinti Otomatik Blog Üretimi": her gün 02:00, fiyatı düşenleri çek → Groq ile yazı üret → `blogs`'a kaydet). Fiyatı düşen ürün bulunamadığı günlerde model boş alanlarla yazı üretmiş, kayıt kontrolsüz yapılmış. 3 rehber `scripts/seed-blogs.js` dışında, elle eklenmiş başlık + görsel + boş içerik.

## Yazı listesi

Sınıf: **YT** = yer tutucu, **BŞ** = boş şablon, **ÜR** = gerçek ürün, **ÇİFT** = aynı ürün için ikinci yazı.

| Yayın | Slug | Uzunluk | Sınıf | Not |
|---|---|---|---|---|
| 08-17 | crosswave-omnifind-islak-kuru-supurme-makinesi | 1750 | ÜR | Başlıkta "süpürme" (süpürge olmalı) |
| 08-16 | en-iyi-fiyat-garantisi-indirimli-urunler | 1013 | BŞ | H2 yok |
| 08-12 | en-iyi-kablosuz-dikey-supurge-ty6t88tr-x-force-flex-8-60 | 1351 | ÇİFT | X-Force Flex |
| 08-11 | kablosuz-dikey-supurge-firsati-ty6t88tr-x-force-flex-8-60-max | 1444 | ÜR | X-Force Flex, CJK |
| 08-10 | en-iyi-fiyata-urunler-indirimli-alisveris | 1213 | BŞ | "BuProduct'imiz" |
| 08-09 | kleen-pirantech-cb-107c-buharli-temizlik-makinesi-yedek-parcalar | 1523 | ÇİFT | Kleen CB-107c |
| 08-08 | buharli-temizlik-makinesi-yedek-mop-bezi-aparat-seti | 1636 | ÜR | Kleen CB-107c, CJK |
| 08-06 | mikrofonlu-kulakici-kulaklik-fiyatlari | 1206 | ÇİFT | BK-10, CJK |
| 08-05 | kulakici-kulaklik-mikrofonlu-siyah-bk10-indirimi | 1220 | ÜR | BK-10, CJK |
| 08-04 | en-iyi-fiyata-urunler | 888 | BŞ | |
| 08-03 | onvo-ovdss01-led-aydinlatmali-dikey-sarjli-supurge | 1065 | ÜR | Onvo, CJK |
| 08-02 | en-ucuz-dikey-sarjli-supurge-fiyatlari | 1589 | ÇİFT | Başlık kategori, içerik yalnızca Onvo; CJK |
| 08-01 | en-iyi-fiyata-urunlerimiz | 989 | BŞ | |
| 07-31 | soundpeats-c30-hybrid-anc-ldac-tws-kablosuz-kulaklik | 1615 | ÇİFT | Soundpeats C30, "Turkcell" |
| 07-30 | soundpeats-c30-hibrit-anc-kablosuz-kulaklik | 1508 | ÜR | Soundpeats C30 |
| 07-28 | katlanabilir-yatak-koltuk-ustu-hasta-servis-masasi | 1340 | ÇİFT | Servis masası |
| 07-27 | katlanabilir-yatak-koltuk-ustu-hasta-servis-masasi-laptop-bilgisayar-sehpasi | 1288 | ÜR | Servis masası |
| 07-26 | en-iyi-fiya-urunleri-kesfedin | 798 | BŞ | Slug yazım hatası "fiya", CJK |
| 07-25 | urunu-en-uygun-fiyata-satin-alin | 889 | BŞ | "... TL", CJK |
| 07-24 | indirimli-urun-firsati | 1174 | BŞ | "... TL" |
| 07-23 | en-iyi-fiyata-urun-indirimi | 966 | BŞ | |
| 07-22 | en-iyi-urunler-icin-ozel-indirim-firsatlari | 994 | BŞ | Excerpt'te "Eski fiyat:  TL" |
| 07-21 | urun-indirimi-en-iyi-firsatlar | 795 | BŞ | "mới fiyata" (Vietnamca) |
| 07-19 | en-iyi-urunleri-uygun-fiyata-alin | 841 | BŞ | |
| 07-18 | en-uygun-fiyata-urun-indirimi | 1194 | BŞ | |
| 07-18 | en-uygun-urun-fiyatlari | 917 | BŞ | CJK |
| 07-17 | indirimli-urun-firsati-kacirma | 1402 | BŞ | Başlık "Indirimli" (İ değil I), "[Ürün adı]" |
| 07-16 | indirimli-urun-firsatlari | 987 | BŞ | "produkter", CJK |
| 07-15 | en-iyi-urun-firsatlari-icin-piinti-com | 930 | BŞ | |
| 07-14 | en-iyi-urun-secenekleri | 1384 | BŞ | |
| 07-13 | en-iyi-firsatlar-icin-piinti-comda-ara | 1305 | BŞ | "100 TL" örnek |
| 07-12 | en-iyi-fiyatla-urun-almanin-sirlari | 1481 | BŞ | "[Eski fiyat]", excerpt 20 karakter |
| 07-11 | en-uygun-fiyata-urun-satin-alin | 1011 | BŞ | "current fiyatı" |
| 07-10 | piinti-com-urunler | 1047 | BŞ | |
| 07-09 | en-iyi-fiyata-urun-secenekleri | 1416 | BŞ | "detailed", "fiyatlandsamanda" |
| 07-06 | robot-supurge-alirken-nelere-dikkat-edilmeli-2026 | 24 | YT | Görselli, içerik yok |
| 07-03 | ogrenciler-icin-en-iyi-fiyat-performans-laptoplar | 24 | YT | Görselli, içerik yok |
| 07-01 | 2026-en-iyi-akilli-saatler-karsilastirma | 24 | YT | Görselli, içerik yok |

## Tekrar / yamyamlaşma

- 22 BŞ yazı aynı aramayı hedefliyor ("en iyi fiyata ürünler", "indirimli ürün fırsatı") ve hiçbiri ürün içermiyor.
- 6 ürün için 13 yazı var: X-Force Flex (2), Kleen CB-107c (2), BK-10 kulaklık (2), Onvo OVDSS01 (2, biri "en ucuz dikey şarjlı süpürge" başlıklı), Soundpeats C30 (2), hasta servis masası (2), Crosswave Omnifind (1).

## Yazım tutarsızlıkları

- "Piinti.com", "Piinti", "piinti.com" karışık. Marka adı "Piinti" olmalı.
- Başlıkta "Indirimli" (İ yerine I), "Süpürme Makinesi" (süpürge), "için"/"İçin" karışık büyük harf.
- Ürün adları farklı yazılmış: "Cb-107c" / "CB-107C", "Hybrid" / "Hibrit", "Ldac" / "LDAC", "sehpaşı".
- İngilizce/Vietnamca/Çince kelime sızıntısı: detailed, current, currently, produkter, mới, 以前, 投资, 現在.
- 34 yazıda içerik `# Başlık` ile başlıyor; sayfa da başlığı H1 olarak bastığı için iki H1 çıkıyor (kodda düzeltildi: içerikteki ilk H1 atlanıyor, diğerleri H2'ye çevriliyor).

## Şema dosyaları çelişkisi

- `create_blog_table.sql`: `title, slug, excerpt, content, image_url, published_at, created_at`; RLS `SELECT USING (true)`. **Canlı tablo buna uyuyor.**
- `supabase_blogs_setup.sql`: `excerpt` ve `image_url` yok, `meta_description, status ('draft'), updated_at` var; RLS `USING (status = 'published')`. Canlıda uygulanmamış. Bu dosya yanlışlıkla çalıştırılırsa `CREATE TABLE IF NOT EXISTS` atlanır ama policy eklenmeye çalışılır ve `status` kolonu olmadığı için hata verir. Dosyanın silinmesi ya da "kullanılmıyor" notu eklenmesi önerilir (kapsam dışı, dokunulmadı).

## Kodda yapılan koruma (veritabanına yazmadan)

`app/blog/_lib/quality.ts` yer tutucu ve boş şablon yazılarını tanır. Bu yazılar:
- `noindex, follow` alır (sayfa 200 döner, eski linkler kırılmaz),
- blog listesinden, ilgili yazılardan ve `blog-sitemap.xml`'den çıkarılır.

## Önerilen veritabanı işlemleri (kullanıcı çalıştıracak)

`docs/blog-temizlik.sql` dosyasında, yedek alma adımıyla birlikte:
1. 22 BŞ yazıyı sil (ya da yedek tabloya taşı).
2. Çift yazılardan birini sil (5 yazı). `en-ucuz-dikey-sarjli-supurge-fiyatlari` silinmez: slug değerli, içeriği taslakla yenilenir.
3. 3 YT rehberin içeriğini `docs/blog-taslaklar/` altındaki taslaklarla doldur.
4. CJK karakterleri ve "Piinti.com" yazımını düzelt.

Ayrıca n8n akışına kayıt öncesi kontrol eklenmeli (ürün adı boşsa, içerikte `TL,` öncesi sayı yoksa ya da `[` yer tutucu varsa kaydetme) ve içerikte `# ` H1 üretmemesi istenmeli. Bu akış kapsam dışı, dokunulmadı.
