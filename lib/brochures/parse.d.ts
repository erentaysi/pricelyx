export interface Brochure { title: string; date: string; url: string; upcoming: boolean }
export function parseBim(html: string, now?: Date): Brochure[];
export function parseSok(html: string, now?: Date): Brochure[];
export function parsePeriod(text: string, now: Date): { start: number; end: number | null } | null;
