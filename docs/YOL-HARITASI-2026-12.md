# Piinti yol haritası (2 Aralık 2026)

Akakçe'nin ürün ve arama sayfaları incelendi (iPhone 15 Pro Max örneği). Cimri, otomatik ziyaretleri Cloudflare ile
engellediği için yalnızca mağaza sayfaları ve açıklamalarından incelendi.

## Akakçe'de olup bizde olmayanlar
| Akakçe | Piinti | Önem |
|---|---|---|
| Fiyat "18 dakika önce" güncellenmiş, yüzlerce mağaza | TY/HB 15 günde bir (Apify), birkaç XML/Shopify mağazası | En yüksek |
| Her kartta "+8 FİYAT" (kaç mağazada olduğu) ve "Alarm Kur" | Yok | Yüksek, kolay |
| Ürün sayfasında hafıza seçenekleri (256 GB / 512 GB / 1 TB) ve renk seçenekleri, her rengin fiyatı | Renkler tek üründe birleşik, seçenek yok | Orta |
| Fiyat alarmı + "6 saat önce %5,5 düşüş bildirimi gönderildi" | Kod hazır, e-posta servisi yok | Orta |
| "Kargo dahil" fiyat, satıcı adı, stok adedi, teslimat | Kargo metni, stok var/yok | Orta |
| Teknik özellik tablosu | Çoğu üründe boş | Orta |
| Yenilenmiş / ikinci el fiyatlar ayrı bölümde | Yok | Düşük |
| Fiyat grafiği 15 gün / 1 ay / 6 ay / 1 yıl | 30 / 90 gün | Düşük |
| Mobil uygulama, barkod okutma (Akakçe), market fiyatları (Cimri) | Yok | Sonra |

## Bugün yapılanlar
- Ürün sayfası, bütün fiyatlar bayatken "Fiyat dip seviyede · HEMEN AL" diyordu; uydurma "düşme olasılığı %5" sayıları
  vardı. Artık son 7 günde güncellenmiş fiyat yoksa hüküm verilmiyor; uydurma yüzdeler ve "AI" etiketi kaldırıldı.
- Güvenlik: satıcı panelinden bir satıcı kendi mağazasını admin onayı olmadan "onaylı" yapabiliyordu. Kapatıldı
  (satıcı yalnızca feed linki, logo, renk değiştirebilir). Görünüm ve fonksiyon uyarıları düzeltildi.

## Sıralı öneri
1. **Veri (en önemli):** TY/HB tazeleme (bu akşam `APIFY_API_TOKEN`), ardından daha fazla mağaza: Türkiye'deki
   Shopify mağazaları (Civil gibi, ücretsiz), Admitad ortaklık feed'leri (`.env.local`'da Admitad anahtarı var),
   mağaza XML'leri. Amaç: 3+ mağazada 100 ürün.
2. **Liste ve kartlar:** her kartta "N mağaza" ve en ucuz mağaza; arama/kategoride fiyat sıralaması ve hafıza gibi
   filtre çipleri.
3. **Ürün sayfası sadeleştirme (ui-ux-pro-max kuralları):** "TREND SEÇİM", "SMART ANALYTICS", takılı kalan
   "AI COACH ANALİZ EDİYOR / SKOR HESAPLANIYOR" yazıları, ikon yerine emoji, İngilizce "Share" gibi parçalar
   temizlenmeli; ana ürün başlığında marka eksikse eklenmeli; benzer ürünlerden aksesuarlar ayrılmalı.
4. **Varyant seçici:** birleşik üründe hafıza/renk seçenekleri ve her seçeneğin fiyatı (Akakçe gibi).
5. **Fiyat alarmı:** Resend kurulunca açılır; kartlara "Alarm Kur".
6. **Güvenlik:** Supabase Auth'ta "sızdırılmış şifre koruması"nı aç (panelden tek tık); AI Coach ve /git için
   istek sınırı (bot tıklamaları ve Gemini maliyeti).
