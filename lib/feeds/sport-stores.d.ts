import type { FeedItem } from './feed-formats';
export function adaptSportItem(item: FeedItem, html: string, url: string, nodes: any[]): FeedItem | null;
export function sportStoreOf(url: string): string | null;
export function styleCode(raw: string | null | undefined, brand: string | null): string | null;
export function codesFromUrl(url: string): string[];
