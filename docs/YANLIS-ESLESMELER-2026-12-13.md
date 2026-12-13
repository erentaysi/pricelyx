# Yanlış eşleşen ürünler (13 Aralık 2026)

Son 30 günde en az iki mağazada fiyatı olan 4.813 ürün, mağaza linklerindeki adlarla karşılaştırıldı. Yalnızca okundu,
denetim sırasında veritabanında hiçbir şey değişmedi.

**Güncelleme (aynı gün):** 28 ürünün 29 yanlış teklifi ayrıldı (9'u mevcut doğru karta, 20'si 19 yeni karta), satır silinmedi.
Betik ve yedek: `supabase/migrations/20261213130000_separate_wrong_matches.sql`. Kural eklendi: işlemci, RAM, disk ya da
ekran kartı farklı bilgisayarlar birleşmez; donanım başlıkta yoksa mağaza linkindeki addan okunur.

**Sonuç:** 28 ürün kesin yanlış, 6 ürüne gözle bakmak gerekiyor. Link adı okunamayan teklifler (ör. yalnızca numara
içeren linkler) bu yöntemle denetlenemez, yani liste eksik olabilir.

Fiyatı 2 kat ve üstü farklı 90 ürünün çoğu yanlış eşleşme **değil**: barkodları ya da model kodları aynı, fark gerçek
(ör. Puma'nın kendi sitesi ile indirimli Sporthink, Gratis ile Flormar).

## Kesin yanlış: bilgisayar (23)

Aynı seri, farklı işlemci, RAM, disk ya da ekran kartı. Denetlenen 268 bilgisayar/tablet ürününün yaklaşık %9'u.

| Sitedeki ürün | Yanlış olan | Fark |
|---|---|---|
| Lenovo Legion 5 15IAX10 (Ultra 9 275HX, 32 GB) | Trendyol 311.011 TL | Ultra 7 255HX, 96 GB |
| Lenovo IdeaPad Slim 3 (Ryzen 5 7535HS, 1 TB) | Trendyol 29.000 TL | 512 GB |
| Asus Vivobook S16 (Core 7 240H, 1 TB) | Trendyol 59.999 TL | Başka model: ExpertBook P1, 512 GB |
| Casper G920.1490-CX90X-E (RTX 5090) | Casper 153.944 TL | RTX 5070 Ti, başka işlemci |
| Casper G920.1490-CF90X-E (RTX 5090) | Casper 156.717 TL | RTX 5070 Ti, başka işlemci |
| Casper G920.1490-DF90X-E (RTX 5090) | Casper 162.922 TL | RTX 5070 Ti, başka işlemci |
| Casper G920.1490-EN90X-E (64 GB, 4 TB) | Casper 236.263 TL | 16 GB, 1 TB |
| Casper G920.1490-EX90X-E (64 GB, 2 TB) | Casper 233.358 TL | 500 GB |
| Casper G915.1362-DF60X-C (RTX 5060) | Casper 129.255 TL | RTX 5070, 500 GB |
| Casper G870.1362-BX60X-C (RTX 5060, 16 GB) | Casper 125.360 TL | RTX 4050, 64 GB |
| Casper Nirvana X600.7430-BV00X (500 GB) | Trendyol 42.000 TL | 1 TB |
| Asus TUF F16 FX607VU-RL144 (512 GB) | Hepsiburada 80.997 TL | 1 TB |
| Lenovo ThinkBook 16 G8 (Ultra 7 255H) | Trendyol 65.999 TL | G6, i5-13420H |
| Dell Pro 15 PV15250 (16 GB) | Trendyol ve Hepsiburada | 8 GB |
| Monster Tulpar T7 V26.4 (500 GB) | Hepsiburada 115.299 TL | 1 TB |
| MSI Cyborg 15 A13VE-2268 (1 TB) | Trendyol 52.090 TL | 512 GB |
| Monster Abra A5 V22.1.14 (24 GB) | Trendyol 81.999 TL | V22.1.4, 16 GB |
| Monster Abra A7 V15.5.4 (16 GB, 1 TB) | Trendyol 66.799 TL | V15.5.7, 8 GB, 500 GB |
| Lenovo IdeaPad Slim 3 83K2001WTR (512 GB) | Trendyol 54.899 TL | Başka kod: 83EM005UTR |
| Lenovo IdeaPad Slim 3 83K2001VTR (16 GB) | Hepsiburada 54.999 TL | 24 GB |
| Asus Vivobook 15 X1504VA-BQ5382W (256 GB) | Hepsiburada 32.009 TL | 512 GB |
| Huawei MateBook D16 (1 TB) | Trendyol 40.149 TL | 512 GB |
| Lenovo LOQ 15IPH11 83SL001PTR (1 TB) | Hepsiburada 135.999 TL | 2 TB |

## Kesin yanlış: diğer (5)

| Sitedeki ürün | Yanlış olan | Fark |
|---|---|---|
| Dreame L10s Pro Ultra Heat | Trendyol 13.499 TL | Başka robot: L10s Pro Gen 2 |
| Grundig VCP 7330 | Hepsiburada 7.990 TL | Başka model: VCW 7230 (ıslak kuru) |
| Grundig VCC 2171 | Hepsiburada 4.300 TL | Başka model: VCC 2170 |
| Paco Rabanne Invictus EDT 100 ml | Gratis ve Rossmann | Biri tek şişe EDP, öbürü 3'lü EDT seti |
| Rabanne 1 Million Elixir 100 ml | Gratis ve Rossmann | Biri tek şişe, öbürü 3'lü set |

## Gözle bakılacak (6)

- Miele Boost CX1 Cat&Dog: Trendyol linkinde "PowerLine Grafit Gri", Cat&Dog yazmıyor.
- Arnica Solara ET13450: MediaMarkt'taki kod ET13452, yalnızca renk farkı olabilir.
- Reflex Plus Longevity kedi maması: Petlebi 800 gr, Koçtaş 900 gr yazıyor.
- Apliqa Nilüfer avize: Karaca'da adı "Vita 7'li".
- Stanley IceFlow 0,89 L Black 2.0: Sporthink'te 0,8 L yazıyor.
- Fantom Provac P 5000: Trendyol 1.199 TL, Hepsiburada 3.885 TL. Ürün aynı görünüyor, fiyat şüpheli.

## Neden oluyor

Eşleştirici bilgisayarlarda seri adını görünce ürünü aynı sayıyor; işlemci, RAM, disk ya da ekran kartı farklıysa
durmuyor. Yalnız bu listeyi temizlemek yetmez, kural da eklenmeli; yoksa aynı hata yeni ürünlerde tekrar eder.

## Yeni kuralın bulduğu, aynı gün ayrılanlar (9)

| Sitedeki ürün | Yanlış olan |
|---|---|
| Thunderobot RS16 (16 GB) | Hepsiburada: 32 GB |
| GameRaider Ignia GR16 (64 GB, 2 TB) | Trendyol: 16 GB, 1 TB |
| Game Garaj Slayer X7T-5070 C2 (32 GB) | Trendyol: C7, 16 GB |
| Dell Alienware 16 Aurora (32 GB) | Trendyol: 16 GB |
| Lenovo Legion Pro 5 16ADR10 (RTX 5060) | Trendyol: RTX 5070 |
| Lenovo IdeaPad Slim 3 83K2001WTR (512 GB) | Hepsiburada: 1 TB |
| Casper G870.1362-DFA0X-C (1 TB) | Casper: 2 TB + 2 TB |
| Casper G870.1362-BVJ0X-C (RTX 3050) | Casper: RTX 4050 |
| Casper G870.210H-DF60X-C (RTX 5060) | Casper: RTX 4050, başka işlemci |

## Üçüncü tur: Casper'ın model kodu farklı olanlar, aynı gün ayrılanlar (13)

Casper bütün seçenekleri aynı adla sattığı için teklifleri başka mağazanın farklı kodlu kartına bağlanmıştı
(ör. MediaMarkt G870.1362-DF70X-C 32 GB ile Casper G870.1362-CQ70R-C 24 GB). 12 teklif yeni karta, 1 teklif
(G870.1362-CX70X-C) sitedeki doğru karta taşındı. Yedek: archive.wrong_20261213c_*. Adlar artık model kodunu
içerdiği için yeni teklifler farklı koda bağlanmaz (lib/feeds/casper-title.js).

## Aynı model kodlu Casper ve MediaMarkt kartları (aynı gün)

28 G870/G915 çiftinden 24'ü tek kartta birleştirildi (yedek: archive.join_casper_20261213_*; hiçbir satır silinmedi).
Fiyat farkı %25'i geçen 4 çift MediaMarkt fiyatı yenilenince bakılmak üzere bekliyor: G870.1362-BXJ0X-C (74.926 / 134.899),
G870.1362-DXA0R-C (107.404 / 145.799), G870.1362-GX60X-C (126.482 / 161.099), G870.1362-DNA0R-C (125.888 / 158.499).
Kalan 11 çift (G880, G887, Nirvana S100 ve S200) aynı akşam birleştirildi (archive.join_casper_20261213b_*).
