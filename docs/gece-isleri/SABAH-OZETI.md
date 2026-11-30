# Sabah özeti (2026-12-01)

Hiçbir şey push edilmedi, veritabanına yazılmadı, hiçbir şey silinmedi, scraper çalıştırılmadı.
İki branch var, ikisi de main'den açıldı:
- `feat/magaza-kaynaklari`: mağaza büyütme (XML + Shopify + admin formu + cron), 1 commit
- `gece-isleri`: gece işleri 1-8, her iş ayrı commit

Her işten sonra `next build` ve testler çalıştı. Hepsi geçti.

## Mağaza büyütme (feat/magaza-kaynaklari)
- Yapıldı: Google Shopping XML + eski format (tek eşleme tablosu), Shopify mağaza tipi, admin "Mağaza ekle" formu,
  her mağaza ayrı istekte, gece 04:00 cron. Shopify'a nazik: mağazalar sırayla, sayfa arası 3 sn, 429 gelirse o gün atla.
- Test: Google Shopping örneğinde 16 ürünün 9'u mevcut ürüne bağlandı (6'sı barkodla, 3'ü başlıkla), 6'sı yeni ürün olarak açılacak, 1'i fiyatsız olduğu için reddedildi.
  Bir hatalı eşleşme var: "Dreame X40 Siyah" ürünü "Beyaz" ürüne bağlandı (eşleştiricinin renk sorunu, aşağıya bak).
- Shopify testi YAPILAMADI: Shopify bu bilgisayarın IP'sine "local_rate_limited" (429) veriyor. 01:05'teki tek deneme de 429.

## Gece işleri (gece-isleri)
| # | İş | Durum |
|---|---|---|
| 1 | Salt okunur kontrol | Yapıldı. `docs/gece-isleri/1-kontrol.md` |
| 2 | Amazon tag + ürüne özel link | Yapıldı. Ayrıca /git'teki hata düzeltildi: LG affiliate linki hiç çalışmıyordu |
| 3 | Kopya ürün 308 yönlendirme + liste/sitemap filtresi | Yapıldı. Şu an alt ürünlerin slug'ı olmadığı için canlıda denenemedi |
| 4 | Birleştirme dry-run | Yapıldı. `docs/gece-isleri/4-birlestirme-dry-run.md` |
| 5 | Scraper'lar model koduyla arasın | Yapıldı, çalıştırılmadı. Kanz atlandı: arama adresi bulunamadı |
| 6 | Fiyat grafiği 30/90 gün | Yapıldı, tarayıcıda kontrol edildi |
| 7 | Gemini anahtarı + rating_source | Yapıldı. Gemini çağrısı gerçek API ile doğrulandı |
| 8 | Fiyat alarmını gizle | Yapıldı. Tek ayar: `NEXT_PUBLIC_ENABLE_PRICE_ALERTS=true` |

## Senin yapman gerekenler (sırayla)
1. Supabase'de 2 SQL çalıştır (yalnızca kolon ekliyorlar):
   - `supabase/migrations/20261201010000_rating_source.sql` (gece-isleri): **deploy'dan önce** çalışmalı, ingest bu kolona yazıyor.
   - `supabase/migrations/20261201000000_vendor_sources.sql` (feat/magaza-kaynaklari): bu branch deploy edilmeden önce.
2. Cron'u açmadan önce 20 mağazanın test XML linkini temizle, yoksa her gece 20 hata ve 20 Discord uyarısı gelir:
   `UPDATE vendors SET xml_feed_url = NULL WHERE xml_feed_url LIKE 'http://localhost%';`
3. Renk kararı: dry-run'daki 952 birleşmenin 238'i farklı renkleri birleştiriyor. Kabul edersen `dry-run-output/merge_plan.sql`'i çalıştır.
4. Shopify testini kendin tetikle (IP engeli kalkınca): admin panelinde "Mağaza ekle" → Shopify → civilim.com.
5. İki branch'i birleştirirken `package.json` dosyasının test satırlarında küçük bir çakışma çıkacak: iki branch'teki satırları da tut.

## Gece fark ettiklerim (dokunmadım)
- Fiyatlar 1 Kasım'dan beri güncellenmiyor (son kayıt 2026-11-01). 30 günlük grafik çoğu üründe boş.
- 772 fiyat satırında ürün linki boş (n11, MediaMarkt, Çiçeksepeti, Vatan, Hepsiburada, Teknosa, Pazarama, PttAVM, Trendyol).
- `product_reviews` tablosu yok: yorum özeti her üründe "henüz inceleme yok" diyor.
- affiliate_campaigns'taki 20 kampanya örnek veri gibi görünüyor (PRIME50 vb. kodlar, linkler mağaza ana sayfası).
- Kopya/test mağazalar: n11 (4) ile N11 (12), Teknomarket / teknomarket2 / tecnomarkt / testmagazası / Kanz (3'er fiyat).
- Admin "Onayla / Askıya Al" butonları istemciden vendors.status güncelliyor; RLS sonrası bu yetki yok, butonlar çalışmıyor olmalı.
