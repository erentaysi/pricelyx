# Frankfurt'a taşıma — 18 Aralık 2026, 22:00 (TR)


> 17 Aralık gecesi ertelendi: Supabase'te arıza vardı (projelere bağlanırken 526 hatası; AB bölgelerinde proje işlemlerinde gecikme).
> Başlamadan önce status.supabase.com yeşil olmalı. Yeşil değilse yine ertelenir.
Eski proje: `gocwltgntiiklxwljdin` (Seul, ap-northeast-2). Yeni proje: Frankfurt (eu-central-1).
Supabase'in "yeni projeye geri yükle" özelliği veriyi aynı bölgede bırakır; bu yüzden döküm + yükleme yapılır.

Boyut: 625 MB veritabanı, 10 kullanıcı (e-posta + Google), 13 dosya (42 MB, `social` deposu), 3 zamanlı iş.
Edge function yok, vault sırrı yok.

## Akşamdan önce (sahibi)
1. Supabase → New project → ad `piinti-fra`, bölge **Central EU (Frankfurt)**, Pro planda, compute **Micro**.
   Veritabanı şifresini güçlü seç ve bir yere kaydet.
2. Eski projenin veritabanı şifresi: Settings → Database → (bilinmiyorsa) Reset database password.
   Uygulama şifre değil anahtar kullanır; sıfırlamak siteyi etkilemez.
3. İki bağlantı adresini (Connect → Session pooler) Claude'a güvenli şekilde ver (`.env.migrate` dosyasına yaz, git'e girmez).

## Gece akışı
| Saat | Adım | Kim |
|---|---|---|
| 21:45 | PostgreSQL 17 araçları kurulu mu, iki veritabanına bağlanılıyor mu | Claude |
| 22:00 | GitHub zamanlı işleri ve Vercel cron'ları durdurulur (yazma durur, site açık kalır) | Claude |
| 22:05 | Eski veritabanının dökümü (`pg_dump`, şema + veri, auth dahil) | Claude |
| 22:25 | Yeni projeye yükleme (`psql`) + `scripts/migrate/after-restore.sql` | Claude |
| 22:45 | Dosyalar: `node scripts/migrate/copy-storage.mjs`; eski depo adresleri yeniyle değiştirilir (12 sosyal gönderi, 1 ürün) | Claude |
| 22:50 | Doğrulama: `node scripts/migrate/verify-counts.mjs` — her tablo ve kullanıcı sayısı aynı olmalı | Claude |
| 23:00 | Giriş ayarları: Site URL, yönlendirme adresleri, Google girişi (client id/secret) yeni projeye girilir; Google Cloud'da yeni geri dönüş adresi eklenir | Sahibi (Claude adım adım söyler) |
| 23:10 | Vercel ortam değişkenleri (URL, anon, service_role) + GitHub sırları (URL, service_role) + `.env.local` güncellenir; `vercel.json` → `"regions": ["fra1"]` | Sahibi + Claude |
| 23:20 | Yayın, canlı kontrol (ana sayfa, arama, ürün, rehber, giriş, sağlık kontrolü), zamanlı işler geri açılır | Claude |

## Geri dönüş
Sorun çıkarsa Vercel ve GitHub'daki eski değerler geri yazılıp yeniden yayınlanır; eski proje 2–3 gün açık durur,
sonra (sahibinin onayıyla) duraklatılır. Taşıma sırasında eski veritabanına hiçbir şey silinmez.

## Bilinenler
- Kullanıcılar bir kez çıkış yapmış olur (yeni proje yeni imza anahtarı kullanır); şifreleri aynı kalır.
- Supabase MCP'deki proje kimliği ve hafızadaki notlar yeni projeye göre güncellenir.
