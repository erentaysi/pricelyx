export interface FeedItem {
  id: string | null;
  title: string | null;
  price: string | null;
  originalPrice: string | null;
  url: string | null;
  barcode: string | null;
  /** Aynı rengin bütün beden barkodları (birden çoksa). */
  barcodes?: string[];
  brand: string | null;
  /** null: kaynak stok bilgisi vermiyor (stokta sayılmaz, "stokta yok" da denmez). */
  inStock: boolean | null;
  image: string | null;
  /** Kargo yazısı; null: kaynak söylemiyor (eskisi silinir), undefined: bu kaynaktan kargo okunmaz. */
  shipping?: string | null;
  handle?: string;
  /** Ortaklık (affiliate) takip linki; varsa "Mağazaya git" bunu kullanır, url temiz mağaza linkidir. */
  affiliateUrl?: string | null;
  /** Varyant grubu (g:item_group_id): beden/renk satırlarını tek ürüne indirmek için. */
  groupId?: string | null;
  /** Kaynaktan okunan teknik özellikler (lib/specs.js). */
  specs?: Record<string, string>;
  /** Yalnız barkod / model kodu (ya da hacmi aynı, çok yakın ad) ile eşleşir; ada bakarak bağlanmaz. */
  strictMatch?: boolean;
  /** Mağazanın kendi menüsünden kategori; categoryForced değilse önce ürün adına bakılır. */
  categorySlug?: string | null;
  categoryForced?: boolean;
}
export interface FeedFormat {
  name: string;
  items: string[];
  fields: Partial<Record<'id' | 'title' | 'price' | 'originalPrice' | 'url' | 'barcode' | 'brand' | 'availability' | 'image', string[]>>;
}
export const FEED_FORMATS: FeedFormat[];
export function parseFeedXml(xml: string): any;
export function extractFeedItems(doc: any): { format: string | null; items: FeedItem[] };
export function parseInStock(raw: unknown): boolean;
export function normalizeShopifyUrl(input: string): string;
export function shopifyProductToItem(storeUrl: string, p: any): FeedItem;
