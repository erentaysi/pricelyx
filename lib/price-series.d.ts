export interface SeriesRow { t: number; min: number | null; minStore: string | null; [store: string]: number | string | null }
export function buildDailySeries(
  history: Array<{ price: number; recorded_at: string; vendor?: string | null }>,
  opts?: { since?: number; until?: number; maxStores?: number; maxCarryDays?: number }
): { stores: string[]; rows: SeriesRow[] };
export function dayKey(d: number | string | Date): number;
