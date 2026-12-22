import { homeLastKey } from '../persistence/keys';
import { storage } from '../persistence/keyValue';

export type HomeMode = 'vocabulary' | 'characters';

/** The counts Home showed, so the next visit can say what changed. */
export interface HomeSnapshot {
  mastered: number;
  firm: number;
  recalled: number;
  learning: number;
}

const COUNTS = ['mastered', 'firm', 'recalled', 'learning'] as const;
const countsOf = (value: HomeSnapshot): HomeSnapshot =>
  ({ mastered: value.mastered, firm: value.firm, recalled: value.recalled, learning: value.learning });

/** What Home showed last time, per mode and level set. Read once per visit, then replaced, so each gain is named once. */
export const readHomeSnapshot = (mode: HomeMode, scope: string): HomeSnapshot | null => {
  try {
    const value: unknown = JSON.parse(storage.read(homeLastKey(mode)) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const record = value as Record<string, unknown>;
    // Different levels mean different totals; comparing them would invent gains.
    if (record.scope !== scope || !COUNTS.every((count) => Number.isInteger(record[count]))) return null;
    return countsOf(record as unknown as HomeSnapshot);
  } catch {
    return null;
  }
};

export const rememberHomeSnapshot = (mode: HomeMode, scope: string, summary: HomeSnapshot) => {
  try {
    storage.write(homeLastKey(mode), JSON.stringify({ scope, ...countsOf(summary) }));
  } catch { /* The gain line is a nicety; storage may be full or blocked. */ }
};
