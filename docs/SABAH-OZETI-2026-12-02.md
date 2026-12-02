# Sabah özeti — 2 Aralık 2026

Gece boyunca yapılanlar canlıda (main'e push edildi, Vercel deploy etti). Her işten sonra build ve testler çalıştı; hepsi geçti.

## En önemli bulgu: sitede uydurma fiyatlar vardı
- `scripts/mock-prices.js` gerçek mağazalar adına **772 uydurma fiyat** yazmıştı (n11, MediaMarkt, Vatan, Pazarama,
  Teknosa, Çiçeksepeti, PttAVM ve bazı Trendyol/Hepsiburada satırları): fiyat başka mağazadan rastgele -%10..+%15
  oynatılmış, sahte "eski fiyat" (×1,1) ile sahte indirim, linki boş. Grafiklere de 1.531 uydurma geçmiş kaydı eklemişti.
- Canlıya karışmış test feed'i: 6 test "mağazası" (N11, Kanz, testmagazası...) 3 bebek ürününe aynı fiyatla bağlıydı.
- `/kampanyalar` sayfasında 20 uydurma kampanya ve kupon kodu (PRIME50, FEST25...) vardı; "gece yarısında son bulacak"
  geri sayımı ve hiçbir yere göndermeyen bir e-posta bülteni formu vardı.
- Amazon anahtarları gerçek olmadığı için Amazon güncelleme kodu **rastgele fiyat** üretecek durumdaydı (hiç yazılmamış).

**Yapılan:** Sitede artık mağaza linki olmayan hiçbir fiyat gösterilmiyor ve hesaba girmiyor; test feed'inin linkleri
boşaltıldı; sahte kampanyalar, sahte aciliyet, ölü form ve "yüz binlerce ürün / milyonlarca kişi" iddiaları kaldırıldı;
uydurma veri üreten betikler silindi; Amazon kodu anahtar yoksa hiçbir şey döndürmüyor.

**Gerçek tablo (yalnızca linkli fiyatlar):** 6.891 ürünün fiyatı var, 2+ mağazada 333 (%4,8), **3+ mağazada 7 ürün**.
Son 30 günde güncellenmiş fiyat **0** (veri hattı 1 Kasım'dan beri kapalı).

## Diğer işler
| İş | Durum |
|---|---|
| Cron ve admin "Mağaza ekle" Vercel'de 500 veriyordu (jsdom çöküyordu) | Düzeltildi, canlıda doğrulandı |
| Supabase'deki 404/400 hataları: eksik `product_reviews` tablosu, `brand_id=eq.null` | Tablo eklendi, sorgu düzeltildi |
| Collation uyarısı (432 uyarı/saat) | 43 indeks yeniden kuruldu, sürüm eşitlendi |
| AI Coach | Gemini'ye bağlandı (~2 sn), 24 saat Supabase önbelleği, veri yoksa dürüst not, bayat fiyatla "şimdi al" demiyor. Canlıda doğrulandı |
| Her sayfadaki çalışmayan "AI Asistanı" balonu | Kaldırıldı |
| Fiyat grafiği | En düşük fiyat çizgisi + mağaza başına çizgi; bayat mağaza 8 gün sonra düşer |
| Fiyat alarmı | Gerçek e-posta gönderimi (Resend), abonelikten çıkma linki, günlük kontrol; **ayar kapalı** |
| Admin "Onayla / Askıya Al" butonları | Düzeltildi (sunucudan güncelleniyor). Admin hesabıyla bir kez dene |
| Mağaza linkleri | `rel="sponsored nofollow"` (Google kuralı). Son tıklamaların çoğu bot |
| Civil | Shopify kaynağına bağlandı; gece 04:00 cron'unda fiyatları güncellenecek (sonuç aşağıda) |

## Senin yapacakların (sırayla)
1. **Uydurma fiyatları kalıcı kaldır (önerilir):** Supabase SQL Editor'da
   `supabase/migrations/20261202030000_archive_mock_prices.sql` dosyasını çalıştır. Önce yedek tabloya kopyalar, sonra
   canlı tablolardan çıkarır; geri alma: `supabase/rollback/20261202030000_restore_mock_prices.sql`.
   Sitede zaten gizli; bu adım veritabanını temizler. (Gece ben çalıştıramadım: silme izni yok.)
2. **Veri kaynağı kararı (en büyük iş):** 3+ mağaza hedefi için Trendyol/Hepsiburada/Amazon'dan güncel fiyat lazım.
   Seçenekler: Apify (yalnız TY+HB), kendi bilgisayarında yerel scraper'lar, mağaza XML/affiliate feed'leri.
   Birleştirme (`merge_plan.sql`) tek başına 3+ mağazayı yalnızca 7'den 22'ye çıkarıyor.
3. **Birleştirme kararı:** `dry-run-output/merges.csv` (959 birleşme, ~%25'i farklı renkleri birleştiriyor). Uygunsa
   `dry-run-output/merge_plan.sql`.
4. **Fiyat alarmı e-postası (isteğe bağlı):** Resend hesabı aç, piinti.com alan adını doğrula (SPF/DKIM), Vercel'e
   `RESEND_API_KEY`, `ALERT_FROM_EMAIL` ("Piinti <alarm@piinti.com>"), `ALERT_LINK_SECRET` (uzun rastgele metin),
   `NEXT_PUBLIC_ENABLE_PRICE_ALERTS=true` ekle ve yeniden deploy et.
5. **Amazon PA-API:** Gerçek anahtar varsa Vercel'e `AMAZON_ACCESS_KEY` / `AMAZON_SECRET_KEY` gir.
6. **Kopya/test mağaza kayıtları:** n11 (#4) ile N11 (#12), Teknomarket/teknomarket2/tecnomarkt/Kanz/testmagazası.
   Fiyatları artık gizli; kayıtları istersen admin panelinden askıya al.

## Civil senkronu (gece kontrolü)
- 04:00–05:00 arası cron **hiç çalışmadı**: veritabanına cron'dan istek gelmedi, Civil fiyatları güncellenmedi.
- Son senkron kaydı **15 Temmuz**. Yani Vercel cron'u aylardır tetiklenmiyor (veri hattının kapalı olmasının asıl sebebi bu olabilir).
- Muhtemel sebepler: Vercel'de `CRON_SECRET` yanlış/eksik (rota 401 döner) ya da cron Vercel panelinde kapalı.
  Vercel'e giriş yapamadığım için bakamadım. **Vercel → Proje → Settings → Cron Jobs** sayfasında cron'ların açık olduğunu
  ve son çalışma sonucunu kontrol et; `CRON_SECRET` ortam değişkeninin tanımlı olduğuna bak.

### Güncelleme (sabah): cron düzeldi
- Sebep: Vercel'de `CRON_SECRET` tanımlı değildi, cron her gece "yetkisiz" deyip 0,3 sn'de dönüyordu. Eklendi, yeniden yayınlandı.
- Civil elle başlatıldı ve çalışıyor: bugün 595 Civil fiyatı güncellendi/eklendi.
- Civil 10.000 ürünlük; artık aynı gece 8 tura kadar kaldığı yerden devam ediyor (~600 ürün/gece, Shopify'a tek tek, yavaş).
- Ayrıca düzeltildi: Next.js önbelleği yüzünden her tur aynı yerden başlıyordu.
