import type { FeedItem } from './feed-formats';
export function adaptStoreItem(item: FeedItem, html: string, url: string): FeedItem | null;
export function beymenCategory(title: string): [string | null, boolean];
export function sizesFromUrl(path: string): string[];
