/**
 * Blog içerik kalite kontrolü.
 * n8n otomasyonu bazı günler ürün verisi olmadan yazı üretti ("eski fiyatı TL, yeni fiyatı TL",
 * "[Ürün adı]"); elle eklenen rehberlerin içeriği ise yer tutucu. Bu yazılar noindex alır,
 * listeden ve sitemap'ten çıkarılır. Ayrıntı: docs/blog-durum-tespiti.md
 */

const MIN_CONTENT_CHARS = 400;

// Doldurulmamış şablon alanları: "[Ürün adı]", "[Eski fiyat]", "fiyatı TL", "fiyatı ... TL", "% indirim" (sayısız)
const TEMPLATE_MARKERS: RegExp[] = [
  /\[(ürün|eski fiyat|yeni fiyat|i̇ndirim|indirim)[^\]]*\]/i,
  /fiyat[ıi]?(mız)?\s*:?\s*(\.\.\.\s*)?(\*\*)?TL\b/i,
  /(^|[^\d\s])\s+%\s*(indirim|oran|'lik)/i,
];

// Şablon işareti taşımayan ama ürün içermeyen genel yazılar (2026-11-29 denetimi).
const LOW_QUALITY_SLUGS = new Set([
  'en-iyi-fiyata-urunler',
  'en-iyi-firsatlar-icin-piinti-comda-ara',
]);

export function isIndexableBlog(content: string | null | undefined, slug?: string): boolean {
  if (!content) return false;
  if (slug && LOW_QUALITY_SLUGS.has(slug)) return false;
  const text = content.trim();
  if (text.length < MIN_CONTENT_CHARS) return false;
  return !TEMPLATE_MARKERS.some((re) => re.test(text));
}

/**
 * Aynı ürün için yazılmış ikinci yazılar → asıl yazı. İkinci yazı canonical'ı asıl yazıya verir,
 * listeden ve sitemap'ten çıkar. docs/blog-temizlik.sql bu yazıları silmeyi önerir.
 */
const DUPLICATE_OF: Record<string, string> = {
  'en-iyi-kablosuz-dikey-supurge-ty6t88tr-x-force-flex-8-60': 'kablosuz-dikey-supurge-firsati-ty6t88tr-x-force-flex-8-60-max',
  'kleen-pirantech-cb-107c-buharli-temizlik-makinesi-yedek-parcalar': 'buharli-temizlik-makinesi-yedek-mop-bezi-aparat-seti',
  'mikrofonlu-kulakici-kulaklik-fiyatlari': 'kulakici-kulaklik-mikrofonlu-siyah-bk10-indirimi',
  'soundpeats-c30-hybrid-anc-ldac-tws-kablosuz-kulaklik': 'soundpeats-c30-hibrit-anc-kablosuz-kulaklik',
  'katlanabilir-yatak-koltuk-ustu-hasta-servis-masasi': 'katlanabilir-yatak-koltuk-ustu-hasta-servis-masasi-laptop-bilgisayar-sehpasi',
};

export function canonicalSlugFor(slug: string): string {
  return DUPLICATE_OF[slug] || slug;
}

/** Listede, ilgili yazılarda ve sitemap'te gösterilecek mi? */
export function isListedBlog(content: string | null | undefined, slug: string): boolean {
  return isIndexableBlog(content, slug) && !DUPLICATE_OF[slug];
}

/** İçerik baştaki "# Başlık" ile başlıyorsa onu atar (sayfa başlığı zaten H1). */
export function stripLeadingH1(content: string): string {
  return content.replace(/^\s*#\s+[^\n]*\n+/, '');
}

export function wordCount(content: string): number {
  return content.replace(/[#*_>`\-\[\]()]/g, ' ').split(/\s+/).filter(Boolean).length;
}
