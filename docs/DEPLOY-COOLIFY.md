# Piinti'yi Vercel'den kendi sunucumuza (Coolify) taşıma

Güncelleme: 22 Aralık 2026. Coolify ücretsiz ve açık kaynak; tek masraf sunucu kirası.
Site alan adı değişene kadar Vercel'de çalışmaya devam eder. Ters giden bir şey olursa alan adı Vercel'e geri çevrilir.

**Durum:** Site bu düzenle bilgisayarda denendi (sayfalar, yönlendirmeler, sosyal görsel, zamanlayıcı). Docker kurulumu henüz denenmedi; ilk deneme sunucuda olacak.

## Parçalar (`docker-compose.coolify.yml`)

| Parça | Ne yapar |
|---|---|
| `web` | Ziyaretçilerin gördüğü site. Alan adı yalnız buna bağlanır. |
| `worker` | Aynı sitenin dışarı kapalı kopyası. Mağaza okumaları burada çalışır, siteyi yavaşlatmaz. |
| `cron` | `vercel.json` içindeki görevleri saatinde başlatır. `CRON_ENABLED=1` olana kadar **kapalıdır**. |

## 1. Sunucu (kullanıcı)
- Ubuntu 24.04, 4 vCPU / 8 GB RAM / 75 GB disk, Avrupa (tercihen Almanya: veritabanı Frankfurt'ta).
- **En kısa süreli (aylık) kirala.** Mağazalar bu sunucuyu reddederse (3. adım) vazgeçebilelim.

## 2. Coolify
1. Sunucuda resmi kurulum komutunu çalıştır: https://coolify.io/docs/get-started/installation
2. `http://SUNUCU_IP:8000` adresinde yönetici hesabını **hemen** aç (ilk açan yönetici olur).
3. Yeni uygulama: GitHub deposu `pricelyx`, dal `main`, tür **Docker Compose**, Base Directory `/`, dosya `/docker-compose.coolify.yml`.
4. Coolify dosyadaki değişkenleri kendisi listeler. Değerleri Vercel → Settings → Environment Variables'tan kopyala. Vercel "Sensitive" değerleri göstermez; onları `.env.local`'dan ya da servisin kendi panelinden al. `CRON_ENABLED` şimdilik `0`.
5. `web` için geçici adres (Coolify'ın verdiği), port 3000. `worker` ve `cron` için adres **verme**.
6. Otomatik yayını (Auto Deploy) kapat; yayını elle başlat.

## 3. Taşımadan önce deneme
1. `web` terminalinde: `node deploy/check-stores.mjs`. Hangi mağazaların bu sunucuyu reddettiğini yazar, veritabanına dokunmaz. 22 Aralık'ta kullanıcının bilgisayarından 54/54 tamamdı; ama Skechers bilgisayardan açılıp Vercel'den 403 vermişti. **Çok sayıda mağaza reddederse taşıma yapma.**
   Bu tek istektir; yüzlerce sayfa okununca başlayan sınırlamayı göstermez.
2. Geçici adreste ana sayfa, ürün, arama, mağaza ve kategori sayfalarına bak. Giriş ve hata yönlendirmeleri canlı siteye (www.piinti.com) gider; bu normal.
3. Geçici adresi paylaşma. Sayfaların canonical adresi zaten www.piinti.com.

## 4. Geçiş (sıra önemli, görev saatleri dışında: örn. 11:00 TR)
1. Bir gün önce alan adının DNS süresini (TTL) 300 saniyeye indir.
2. Coolify'da `web` adresini `https://www.piinti.com` yap, `https://piinti.com` → www yönlendirmesini ekle.
3. DNS'te `piinti.com` ve `www` kayıtlarını sunucunun IP'sine çevir. MX/TXT (e-posta) kayıtlarına **dokunma**.
4. HTTPS sertifikası gelip site açılınca Vercel → Settings → Cron Jobs'u **kapat**.
5. Sonra Coolify'da `CRON_ENABLED=1` yap ve yeniden başlat. İkisi aynı anda açık kalırsa Telegram mesajları iki kez gider.
6. `cron` kaydında "14 görev etkin" yazmalı. 18:00 TR turundan sonra `feed_sync_logs`'a bak.

**Geri dönüş:** `CRON_ENABLED=0`, DNS'i Vercel'e çevir, Vercel Cron'u aç. Bu yüzden Vercel projesini en az 1 hafta silme.

## 5. Sonrası
- 1 hafta sorunsuz geçince Vercel Pro'yu iptal et (kullanıcı).
- Yayın: Coolify'da Deploy. Mağaza turları sırasında (06:00 ve 18:00 TR'den sonraki ~3 saat) yapma; yarım kalan tur bir sonraki turda devam eder.
- Disk: üretilen sayfalar konteynerde birikir, her yayında sıfırlanır. Haftada bir doluluğa bak; %80'i geçerse yeniden yayınla.
- Güvenlik güncellemeleri artık bizde: Ubuntu otomatik güncellemesi açık olsun, SSH parolayla değil anahtarla olsun, 8000 portu herkese açık kalmasın.
- Sunucu tek: kapanırsa site de kapanır. GitHub'daki `uptime.yml` dışarıdan bakıp Telegram'a yazmaya devam eder.

## Panelsiz yol (30 Aralık 2026, önerilen)
Coolify paneli olmadan aynı üç parça, HTTPS için Caddy. Dosyalar `deploy/sunucu/`. Kod sunucuya SSH ile kopyalanır: GitHub'a push ve Vercel yayını gerekmez.
1. `kur.sh` (root, bir kez) → 2. çalışma klasörünü `/opt/piinti`'ye kopyala, `.env` yaz (`CRON_ENABLED=0`, `chmod 600`) → 3. `docker compose -f docker-compose.coolify.yml -f deploy/sunucu/docker-compose.caddy.yml up -d --build` → 4. `docker compose ... exec web node deploy/check-stores.mjs` → 5. sunucu IP'siyle sayfaları dene.
Geçiş: `SITE_ADDRESS=www.piinti.com`, `APEX_ADDRESS=piinti.com`, DNS (Hostinger) → sunucu IP'si, Vercel Cron kapalı, sonra `CRON_ENABLED=1`. DNS'e geçmeden mağaza testi temiz olmalı.
Eksik ayarlar: terminalde `node deploy/sunucu/ayar-gonder.mjs`. Vercel gizli (Secret) ayarları geri vermez; Telegram ve Resend değerlerini betik sorar, ekranda göstermez.
