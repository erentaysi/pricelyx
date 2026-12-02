import type { FeedItem } from './feed-formats';
export function unwrapTrackingUrl(link: string): string | null;
export function collapseVariants(items: FeedItem[]): FeedItem[];
export function parseItemBlock(block: string): FeedItem | null;
export function readGoogleFeedStream(body: ReadableStream<Uint8Array>, opts: { deadline: number }): Promise<{ rows: number; items: FeedItem[] }>;
