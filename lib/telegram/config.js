// Telegram indirim kanalı ayarları. Eşikleri değiştirmek için yalnızca bu dosyayı düzenle.
module.exports = {
  // false: saatlik çalışma yalnızca listeyi çıkarır, mesaj göndermez (deneme modu). true: otomatik gönderim açık.
  AUTO_SEND: false,

  CHANNEL: '@piinti',
  SITE_URL: 'https://www.piinti.com',
  UTM: 'utm_source=telegram&utm_medium=social',

  // "Gerçek indirim" kuralları
  MIN_DROP_PCT: 15,       // yeni fiyat, son 30 günün ortalamasından en az bu kadar (%) düşük olmalı
  MAX_DROP_PCT: 70,       // bundan büyük düşüş büyük ihtimalle veri hatası: paylaşılmaz
  MIN_HISTORY_DAYS: 14,   // en az bu kadar günlük fiyat geçmişi
  FRESH_HOURS: 24,        // fiyat en geç bu kadar saat önce güncellenmiş olmalı
  MIN_PRICE: 100,         // TL; altındaki ürünler paylaşılmaz

  // Spam koruması
  COOLDOWN_DAYS: 7,       // aynı ürün bu kadar gün içinde tekrar paylaşılmaz
  MAX_PER_HOUR: 3,
  MAX_PER_DAY: 20,
  QUIET_START_HOUR: 0,    // İstanbul saati: 00:00 - 08:00 arası gönderim yok
  QUIET_END_HOUR: 8,
};
