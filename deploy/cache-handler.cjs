/**
 * Next 14.2 hatası: süresi dolan 404 sayfası ziyaretçiye verilirken yanıt kodu 404 yapılıyor, arkada yenilenen sayfa da
 * aynı yanıtın koduyla kaydediliyor. Sonradan dolan sayfa (yeni mağaza, 1 Ocak 2027) böylece 404 + noindex kalıyordu.
 * Eski 404 kaydı burada "yok" sayılır: sayfa o ziyarette temiz yanıtla baştan üretilir, kodu doğru yazılır.
 * Yalnız kendi sunucumuzda (next.config.mjs, SELF_HOSTED). Next yükseltilince gerekli mi diye bakılmalı.
 */
const FileSystemCache = require('next/dist/server/lib/incremental-cache/file-system-cache').default;

// 404 verebilen sayfaların en kısa yenileme süresinden (revalidate) kısa olmalı, yoksa hata geri gelir.
const MAX_404_AGE_MS = 10 * 60_000;

module.exports = class CacheHandler extends FileSystemCache {
  async get(...args) {
    const entry = await super.get(...args);
    if (entry?.value?.kind === 'PAGE' && entry.value.status === 404 && Date.now() - entry.lastModified > MAX_404_AGE_MS) return null;
    return entry;
  }
};
