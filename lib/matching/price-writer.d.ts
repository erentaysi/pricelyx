import type { SupabaseClient } from '@supabase/supabase-js';

export const HEARTBEAT_DAYS: number;
export function parsePrice(raw: unknown): number | null;
export function sanitizeOriginalPrice(original: unknown, price: number): number | null;
export function shouldRecordHistory(last: { price: number | string; recorded_at: string } | null, price: number, now?: number): boolean;
export function upsertPriceAndHistory(
  supabase: SupabaseClient,
  productId: string,
  vendorId: number,
  price: unknown,
  url: string,
  inStock?: boolean,
  opts?: { originalPrice?: unknown; shippingInfo?: string | null; canonicalResolved?: boolean; affiliateUrl?: string | null }
): Promise<{ success: boolean; productId?: string; isNew?: boolean; historyInserted?: boolean; error?: string }>;
