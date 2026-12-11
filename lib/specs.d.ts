export type Specs = Record<string, string>;
export function specsFromJsonLd(product: any): Specs;
export function specsFromFeed(raw: any): Specs;
export function specsFromTitle(title: string, opts?: { accessory?: boolean }): Specs;
export function mergeSpecs(stored: any, fromTitle: Specs): Specs;
