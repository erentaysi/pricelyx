-- Piinti blog temizliği (ÖNERİ — otomatik çalıştırılmadı)
-- Supabase SQL Editor'da adım adım çalıştırın. Ayrıntı: docs/blog-durum-tespiti.md

-- 0) Yedek
CREATE TABLE IF NOT EXISTS blogs_yedek_20261129 AS SELECT * FROM blogs;
SELECT count(*) FROM blogs_yedek_20261129; -- 38 olmalı

BEGIN;

-- 1) Boş şablonla üretilmiş 22 yazı (ürün adı/fiyat yok)
DELETE FROM blogs WHERE slug IN (
  'en-iyi-fiyat-garantisi-indirimli-urunler',
  'en-iyi-fiyata-urunler-indirimli-alisveris',
  'en-iyi-fiyata-urunler',
  'en-iyi-fiyata-urunlerimiz',
  'en-iyi-fiya-urunleri-kesfedin',
  'urunu-en-uygun-fiyata-satin-alin',
  'indirimli-urun-firsati',
  'en-iyi-fiyata-urun-indirimi',
  'en-iyi-urunler-icin-ozel-indirim-firsatlari',
  'urun-indirimi-en-iyi-firsatlar',
  'en-iyi-urunleri-uygun-fiyata-alin',
  'en-uygun-fiyata-urun-indirimi',
  'en-uygun-urun-fiyatlari',
  'indirimli-urun-firsati-kacirma',
  'indirimli-urun-firsatlari',
  'en-iyi-urun-firsatlari-icin-piinti-com',
  'en-iyi-urun-secenekleri',
  'en-iyi-firsatlar-icin-piinti-comda-ara',
  'en-iyi-fiyatla-urun-almanin-sirlari',
  'en-uygun-fiyata-urun-satin-alin',
  'piinti-com-urunler',
  'en-iyi-fiyata-urun-secenekleri'
);

-- 2) Aynı ürün için ikinci yazılar (5)
DELETE FROM blogs WHERE slug IN (
  'en-iyi-kablosuz-dikey-supurge-ty6t88tr-x-force-flex-8-60',
  'kleen-pirantech-cb-107c-buharli-temizlik-makinesi-yedek-parcalar',
  'mikrofonlu-kulakici-kulaklik-fiyatlari',
  'soundpeats-c30-hybrid-anc-ldac-tws-kablosuz-kulaklik',
  'katlanabilir-yatak-koltuk-ustu-hasta-servis-masasi'
);
-- Not: 'en-ucuz-dikey-sarjli-supurge-fiyatlari' silinmiyor; slug değerli, içeriği
-- docs/blog-taslaklar/en-ucuz-dikey-sarjli-supurge-fiyatlari.md ile yenilenecek.

-- 3) Yazım düzeltmeleri
UPDATE blogs SET title = 'En İyi Islak ve Kuru Süpürge: Crosswave Omnifind'
  WHERE slug = 'crosswave-omnifind-islak-kuru-supurme-makinesi';
UPDATE blogs SET content = replace(replace(replace(content, '以前', 'önceden'), '投资', 'yatırımı'), '現在', 'şimdi');
UPDATE blogs SET content = regexp_replace(content, '[一-鿿]+', '', 'g') WHERE content ~ '[一-鿿]';
UPDATE blogs SET content = replace(content, 'Turkcell''in sunduğu bu kulaklık', 'Bu kulaklık')
  WHERE slug = 'soundpeats-c30-hibrit-anc-kablosuz-kulaklik';
UPDATE blogs SET content = replace(content, 'Piinti.com', 'Piinti'), excerpt = replace(excerpt, 'Piinti.com', 'Piinti');

-- Kontrol: 11 yazı kalmalı
SELECT slug, length(content) FROM blogs ORDER BY published_at DESC;

COMMIT;  -- sonuç beklendiği gibi değilse ROLLBACK;

-- 4) Taslakları yükleme: docs/blog-taslaklar/*.md dosyalarındaki ön bilgi (title, slug, excerpt)
--    ve gövdeyi admin panelinden ya da aşağıdaki kalıpla girin ($md$ ... $md$ dolar tırnağı):
-- UPDATE blogs SET content = $md$ ...markdown... $md$, published_at = now()
--   WHERE slug = 'robot-supurge-alirken-nelere-dikkat-edilmeli-2026';
