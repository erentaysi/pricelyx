# Scraping'i yeniden başlatma

Scraping 1 Kasım 2026'dan beri duruyor. Bu belge veri hattını güvenle yeniden açmak için sırayla yapılacakları anlatır.
Kod tarafı hazır (branch: `claude/scraping-56e4d2`). Aşağıdaki **veritabanı adımlarını siz çalıştırırsınız**; hiçbiri otomatik çalışmaz.

## Ne değişti

| Konu | Önce | Şimdi |
|---|---|---|
| Eşleştirme | 4 ayrı motor: ingest birebir başlık, sync-xml birebir başlık, `product-matcher.js` Jaccard, scraper'lar barkod → %75 → yeni child ürün | Tek modül: `lib/matching/product-matching.js` (barkod/EAN → marka + model kodu → normalize başlık). Eşleşme her zaman canonical **ana** ürünü döner |
| Fiyat yazma | Her yerde ayrı kod; 11 büyük mağaza güncellemede `price_history` yazmıyordu, sync-xml hiç yazmıyordu | Tek nokta: `lib/matching/price-writer.js` `upsertPriceAndHistory`. İlk kayıt, fiyat değişimi ve 7 günlük heartbeat'te geçmiş yazar, fiyatı ana ürüne yazar |
| Fiyat doğrulama | `"1.299,90"` → 1.2999 gibi hatalar, 0/NaN kabul | `parsePrice`: TR ve EN biçimleri, 0/NaN/≥10 milyon reddedilir |
| Sahte veri | rating 4.8 + rastgele yorum sayısı, `original_price = price × 1.08`, ingest'te 4.5/150 | Kaldırıldı. Puan ve liste fiyatı yalnızca kaynak gerçekten veriyorsa yazılır |
| sync-xml | anon istemci (RLS sonrası yazamıyordu), slug'sız ürün | service role, slug'lı ürün, ortak eşleştirme |

Eşleştirme testleri: `npm run test:matching` (gerçek başlık çiftleri, dry-run'da yakalanan hatalı eşleşmeler dahil).

## Ön koşullar

1. Vercel planı yükseltildi ve bu branch deploy edildi.
2. Vercel ortam değişkenleri: `SUPABASE_SERVICE_ROLE_KEY`, `INGEST_SECRET_KEY`, `CRON_SECRET` (sync-xml kullanılacaksa).
3. Yerelde `.env.local` içinde `NEXT_PUBLIC_SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` (dry-run ve yerel scraper'lar için).

## Adımlar

### 1. Kontroller (yerel)

```powershell
npm run test:matching
```

```powershell
npm run build
```

### 2. Dry-run raporunu yeniden üretin (salt okunur)

Veri dry-run'dan sonra değiştiyse plan eskir; birleştirmeden hemen önce yeniden üretin:

```powershell
node scripts/dry-run-merge-report.js --env .env.local --out dry-run-output
```

Çıktılar `dry-run-output/` içinde:

- `report.md`: önce/sonra 2+ ve 3+ mağaza oranı, mağaza kapsaması, 40 rastgele örnek
- `merges.csv`: her birleşme (Excel'de açın; `method` sütununa göre filtreleyip yanlış olanları görün)
- `merge_plan.sql`, `rollback.sql`: birleştirme ve geri alma
- `targets.csv`: yalnızca 2 mağazada olan ürünler ve diğer mağazalarda aranacak sorgu (bkz. "3+ mağaza hedefi")

29 Kasım 2026 dry-run sonucu: 952 ürün birleşir (63 mevcut canonical child, 672 model kodu, 217 başlık). Fiyatı olan ürün 6891 → 5967 ana ürün; 2+ mağaza %7,8 → %15,3; 3+ mağaza %3,1 → %3,7 (216 → 220).

`merges.csv`'de yanlış bir satır görürseniz o satırı `merge_plan.sql` içindeki `INSERT INTO merge_20261129_map` listesinden silin (ilgili fiyat satırı id'leri planın DELETE/UPDATE listelerinde kalabilir; bu durumda dry-run'ı düzeltip yeniden üretmek daha güvenli).

### 3. Sahte puan ve indirim temizliği (Supabase SQL Editor)

`scripts/sql/cleanup_fake_ratings_and_discounts.sql`:

1. Yalnız **1. bölümü** (SELECT) çalıştırın. 29 Kasım ölçümü: 621 ürün 4.8/rastgele yorum, 775 ürün 4.5/150; 486 fiyat satırında `original_price` bugünkü fiyatın tam ×1.08'i (ilk fiyat geçmişine göre daha fazlası çıkabilir).
2. Sayılar makulse 2-3. bölümü çalıştırın (yedek tabloları oluşturur, tek işlem).
3. Geri almak gerekirse 4. bölüm.

Not: n8n blog akışı `original_price > price` olan ürünlerden "indirim" yazısı üretiyor; bu temizlik yapılmadan blog akışı sahte indirim haberi yazabilir.

### 4. Kopya ürün birleştirme (Supabase SQL Editor)

1. Scraping kapalıyken `dry-run-output/merge_plan.sql`'i çalıştırın. Kopyalar silinmez; `canonical_id` ile ana ürüne bağlanır, fiyatları ve fiyat geçmişi ana ürüne taşınır. Aynı mağazanın iki fiyatı çakışırsa en son güncellenen kalır (silinenler `merge_20261129_prices_bak` tablosunda).
2. Sondaki kontrol sorgusu `dup_prices_left = 0` dönmeli.
3. Sorun olursa `dry-run-output/rollback.sql`.

Sayfa tarafı (başka oturum): kopya ürünlerin sayfası artık fiyatsız kalır. Ürün sayfası `canonical_id` doluysa ana ürüne 301 yönlendirmeli, liste ve sitemap `canonical_id IS NULL` filtrelemeli.

### 5. n8n akışı

Depodaki `n8n-workflow.json` blog akışıdır. Fiyat toplama için şablon: `n8n-ingest-workflow.json`.

1. n8n → Import from file → `n8n-ingest-workflow.json`.
2. Credentials:
   - "Kaynak: Apify veri seti" düğümü: Query Auth, `token` = Apify API token. URL'deki `APIFY_DATASET_ID`'yi doldurun.
   - "POST /api/ingest" düğümü: Header Auth, `Authorization` = `Bearer <INGEST_SECRET_KEY>`.
3. Akışın yaptığı:
   - ürünleri **25'lik** batch'lere böler (`/api/ingest` en fazla 100 kabul eder; 25, 60 sn'lik süre sınırının rahat altında kalır),
   - batch'leri sırayla, 1 sn arayla gönderir,
   - **turun son batch'ini `POST /api/ingest?revalidate=all` ile** gönderir: ana sayfa, kategori ve marka sayfaları tur başına bir kez yenilenir. Diğer batch'ler yalnızca fiyatı yazılan ürün sayfalarını yeniler.
4. Payload alanları (Apify Amazon biçimi zaten uyumlu): `title`/`name`, `price` (sayı ya da `"1.299,90"`), `url`, `brand`, isteğe bağlı `barcode`/`ean`/`gtin`, `originalPrice` (yalnız gerçek liste fiyatı), `rating`, `reviewsCount`, `vendor`.
5. İlk çalıştırmayı **elle ve küçük bir veri setiyle** yapın; her yanıtın `stats` alanına bakın:
   - `skipped` yüksekse: fiyat ya da URL eksik/geçersiz
   - `productsCreated` ≫ `matchedBy` toplamı ise: eşleşme zayıf, başlıkları kontrol edin
   - `historyRows`: bu batch'te yazılan fiyat geçmişi satırı
6. Sonra zamanlamayı açın (şablonda her gün 05:00).

### 6. Yerel scraper'lar

Scraper'lar Supabase'e doğrudan service role ile yazar (ingest'ten geçmez). Önce tek mağazayla deneyin:

```powershell
node scripts/scraper-n11.js
```

Loglarda `[Fiyat yazılamadı]` ya da `[HATA - ÜRÜN]` satırlarını kontrol edin, sonra diğerlerini çalıştırın (`npm run scrape:all` ya da `node scripts/scrapers/run_all.js`). Bu scraper'lar sayfa önbelleğini yenilemez; sayfalar en geç 1 saatte kendiliğinden yenilenir.

### 7. Doğrulama sorguları (salt okunur)

Son 24 saatte mağaza başına yazılan fiyat geçmişi (her mağaza görünmeli):

```sql
SELECT v.name, count(*) AS rows_24h
FROM price_history ph JOIN vendors v ON v.id = ph.vendor_id
WHERE ph.recorded_at > now() - interval '24 hours'
GROUP BY v.name ORDER BY rows_24h DESC;
```

3+ mağaza oranı (ana ürün başına):

```sql
WITH fam AS (
  SELECT product_id, count(DISTINCT vendor_id) AS stores
  FROM product_prices GROUP BY product_id
)
SELECT count(*) FILTER (WHERE stores >= 3) AS three_plus,
       count(*) AS priced,
       round(100.0 * count(*) FILTER (WHERE stores >= 3) / count(*), 1) AS pct
FROM fam;
```

7 günden uzun süredir geçmişi yazılmamış aktif fiyatlar (heartbeat çalışıyorsa tur sonrası 0'a yakın olmalı):

```sql
SELECT count(*) FROM product_prices pp
WHERE pp.updated_at > now() - interval '2 days'
  AND NOT EXISTS (
    SELECT 1 FROM price_history ph
    WHERE ph.product_id = pp.product_id AND ph.vendor_id = pp.vendor_id
      AND ph.recorded_at > now() - interval '7 days');
```

## 3+ mağaza hedefi: gerçekçi beklenti

Birleştirme tek başına 3+ oranını %3,1'den yalnızca %3,7'ye çıkarıyor, çünkü sorun eşleştirmeden çok **kapsama**:

- Trendyol (~3000 ürün) ve Hepsiburada (~2700) kataloğun neredeyse tamamı; ikisinin ortak ürünlerinin çoğunda üçüncü mağaza yok.
- n11, Teknosa, MediaMarkt, Vatan, Pazarama, PttAVM, Çiçeksepeti scraper'ları ~90'ar ürün çekiyor (genel arama kelimeleriyle, ilk 25 sonuç).
- Civil, Toyzz, e-bebek ürünleri başka mağazada neredeyse hiç yok.

Oranı asıl artıracak olan: küçük mağaza scraper'larının genel kelimeler yerine `targets.csv`'deki sorgularla (çoğu model kodu, ör. `lenovo 83JG00BNTR`) araması. Bugün yalnızca 2 mağazada olan ~700 ürün var; bunların üçüncü mağazada bulunması 3+ oranını kabaca %15'e taşır. Bu, ayrı bir iş olarak ele alınmalı (scraper'lara hedef listesi girişi).

## Bilinen açıklar

- `vendors` tablosunda kopya/test kayıtları var: `n11` ve `N11`, `Teknomarket`/`teknomarket2`/`tecnomarkt`, `testmagazası`. Ingest URL'den mağaza adı türetirken `N11` gibi yeni kayıt açabilir; temizlik ayrıca yapılmalı.
- Eşleştirme adayları `ilike` ile bulunur (7064 ürün için hızlı). Ürün sayısı 50 binleri geçerse `pg_trgm` tabanlı bir RPC'ye taşınmalı (şema değişikliği, onayınızla).
- Eşleştirme kesinliği dry-run örneklerinde yüksek ama kusursuz değil (ör. "Saros 20" ile "Saros 20 Sonic"). Birleştirmeden önce `merges.csv`'ye göz atın.
