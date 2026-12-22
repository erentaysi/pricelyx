import type { FeedItem } from './feed-formats';
export function jsonLdNodes(html: string): any[];
export function parseSitemap(xml: string): { isIndex: boolean; locs: string[] };
export function productFromHtml(html: string, pageUrl: string): FeedItem | null;
export function schemaPrice(v: unknown): number | null;
export function titleFromUrl(u: string): string;
export function validGtin(code: unknown): boolean;
export function barcodeFromHtml(html: string): string | null;
export function barcodeFromUrl(u: string): string | null;
