import type { SupabaseClient } from '@supabase/supabase-js';

export const HEARTBEAT_DAYS: number;
export const OUTLIER_FACTOR: number;
export function isOutlierPrice(price: number, otherPrices: Array<number | string>): boolean;
export function parsePrice(raw: unknown): number | null;
export function sanitizeOriginalPrice(original: unknown, price: number): number | null;
export function shouldRecordHistory(last: { price: number | string; recorded_at: string } | null, price: number, now?: number): boolean;
export function listingDecision(
  existing: { price: number | string; product_url: string | null; in_stock: boolean | null; updated_at: string } | null,
  url: string, price: number, inStock?: boolean | null, now?: number
): 'write' | 'switch' | 'skip';
export interface PriceRow {
  price: number | string;
  original_price: number | string | null;
  product_url: string | null;
  in_stock: boolean | null;
  updated_at: string;
  affiliate_url?: string | null;
  shipping_info?: string | null;
  seller_name?: string | null;
}
export function buildPriceRow(
  price: number, url: string, inStock?: boolean | null,
  opts?: { originalPrice?: unknown; shippingInfo?: string | null; sellerName?: string | null; affiliateUrl?: string | null }
): PriceRow;
export function isUnchangedRecent(existing: PriceRow | null | undefined, row: PriceRow, now?: number): boolean;
export function upsertPriceAndHistory(
  supabase: SupabaseClient,
  productId: string,
  vendorId: number,
  price: unknown,
  url: string,
  inStock?: boolean | null,
  opts?: { originalPrice?: unknown; shippingInfo?: string | null; sellerName?: string | null; canonicalResolved?: boolean; affiliateUrl?: string | null }
): Promise<{ success: boolean; productId?: string; isNew?: boolean; historyInserted?: boolean; skipped?: 'variant'; error?: string }>;
