export const MARKETPLACES: Record<number, { name: string; actor: string; costPerItemUsd: number }>;
export const MAX_URLS_PER_VENDOR: number;
export function urlKey(u: string | null | undefined): string;
export type MappedItem = {
  key: string;
  price: number;
  originalPrice: number | null;
  inStock: boolean;
  rating: { rating: number; reviews_count: number; rating_source: string } | null;
  seller: string | null;
  shipping: string | null;
};
export function mapItem(vendorId: number, item: any): MappedItem | null;
export function missedLinks(requested: string[], items: Array<{ url?: string; source_context?: { seed_value?: string } }>): string[];
export function stockAfterMiss(inStock: boolean | null): false | null;
export function selectTargets(
  rows: Array<{ product_id: string; vendor_id: number; product_url: string; last_updated_at: string | null }>,
  maxPerVendor?: number
): Record<number, string[]>;
export function selectWanted(
  rows: Array<{ product_id: string; vendor_id: number; product_url: string; last_updated_at: string | null; slug?: string | null; category_id?: number | null }>,
  impressions: Map<string, number>,
  categoryIds: Set<number>,
  selected: Record<number, string[]>,
  options?: { budgetUsd?: number; now?: number }
): Record<number, string[]>;
export function estimateCostUsd(targets: Record<number, string[]>): number;
export function fitsBudget(currentUsd: number, maxUsd: number, estimateUsd: number): boolean;
export function trimToBudget(targets: Record<number, string[]>, currentUsd: number, maxUsd: number): Record<number, string[]>;
export function webhookSecret(cronSecret: string | undefined | null): string | null;
