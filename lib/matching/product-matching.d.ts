import type { SupabaseClient } from '@supabase/supabase-js';

export interface BrandRow { id: number; name: string }
export interface Fingerprint {
  norm: string;
  tokens: Set<string>;
  digitTokens: Set<string>;
  variants: Set<string>;
  accessories: Set<string>;
  modelCodes: Set<string>;
  brand: string;
  barcode: string | null;
}
export interface ProductRow {
  id: string;
  slug: string | null;
  title: string;
  brand_id: number | null;
  barcode: string | null;
  canonical_id: string | null;
}
export interface MatchInput { title: string; brand?: string | null; barcode?: string | number | null; barcodes?: string[]; url?: string | null; strict?: boolean }

export function foldTr(text: string): string;
export function normalizeTitle(title: string): string;
export function normalizeBrand(name: string | null | undefined): string;
export function cleanBarcode(barcode: unknown): string | null;
export function attachBarcode(supabase: any, productId: string, barcode: unknown, vendorId?: number | null): Promise<'none' | 'set' | 'linked'>;
export function fingerprint(p: MatchInput): Fingerprint;
export function compareFingerprints(a: Fingerprint, b: Fingerprint): {
  match: boolean;
  method: 'barcode' | 'model_code' | 'title' | null;
  score: number;
  reason?: string;
};
export function anchorTokens(fp: Fingerprint): string[];
export function toIlikePattern(token: string): string;
export function seoSlug(text: string): string;
export function resolveCanonical(supabase: SupabaseClient, product: ProductRow): Promise<ProductRow>;
export function resolveBrand(supabase: SupabaseClient, name: string, brandsCache: BrandRow[]): Promise<BrandRow | null>;
export function findMatchingProduct(
  supabase: SupabaseClient,
  item: MatchInput,
  brandsCache: BrandRow[]
): Promise<null | { product: ProductRow; method: string; score: number }>;
export function createProduct(
  supabase: SupabaseClient,
  input: { title: string; brandId?: number | null; categoryId?: number | null; fallbackCategoryId?: number | null; imageUrl?: string | null; barcode?: unknown; isTrend?: boolean; extra?: Record<string, unknown> }
): Promise<{ id: string; slug: string | null }>;
export function matchOrCreateProduct(
  supabase: SupabaseClient,
  item: MatchInput & { categoryId?: number | null; fallbackCategoryId?: number | null; imageUrl?: string | null; isTrend?: boolean; extra?: Record<string, unknown> },
  ctx: { brandsCache: BrandRow[] }
): Promise<{ productId: string; slug: string | null; created: boolean; method: string | null; brandId: number | null }>;
export function isAccessoryTitle(title: string | null | undefined): boolean;
export type TitleSpecs = { gpu: Set<string>; cpu: Set<string>; ml: Set<string>; ram: Set<string>; disk: Set<string> };
export function extractSpecs(title: string): TitleSpecs;
export function specConflict(a: string | TitleSpecs, b: string | TitleSpecs): 'gpu' | 'cpu' | 'ml' | 'ram' | 'disk' | null;
export function urlName(url: string): string;
export type TitleTraits = { colors: Set<string>; gender: Set<string>; child: boolean; bands: Set<string>; flags: string };
export function extractTraits(title: string): TitleTraits;
export function traitConflict(a: string | TitleTraits, b: string | TitleTraits): 'gender' | 'color' | 'band' | 'apple_model' | null;
