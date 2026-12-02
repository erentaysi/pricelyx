export interface Robots { rules: Array<{ allow: boolean; path: string }>; crawlDelay: number | null }
export function parseRobots(text: string, agent?: string): Robots;
export function isAllowed(robots: Robots, url: string): boolean;
