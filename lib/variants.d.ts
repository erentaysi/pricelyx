export type Variant = { key: string; label: string; colors: string[]; measures: string[]; code: string; accessory: boolean };
export type VariantCandidate = { id: string; slug: string | null; title: string; best_price: number | string | null; store_count: number | null };
export type VariantOption = VariantCandidate & { label: string; current: boolean };
export function variantOf(title: string): Variant;
export function searchWords(key: string): string[];
export function buildVariantOptions(current: VariantCandidate, candidates: VariantCandidate[], max?: number): VariantOption[];
export function modelCode(title: string): string;
