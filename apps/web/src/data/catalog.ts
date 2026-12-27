import { createSignal } from 'solid-js';
import type { HskLevel } from '../types';
import { isHskLevel } from '../utils/parse';
import rawLevels from './characterLevels.json';

function buildCatalog(levels: Record<string, number>, common: string[]) {
  const other = new Set(common.filter(char => !levels[char]));
  return { levels, other, count: Object.keys(levels).length + other.size };
}

const [catalog, setCatalog] = createSignal(buildCatalog(rawLevels, [...__COMMON_CHARACTERS__]));

export const otherCharacters = (): ReadonlySet<string> => catalog().other;
export const inCharacterCatalog = (char: string) => !!characterLevel(char) || otherCharacters().has(char);
export const characterCount = () => catalog().count;

export interface CatalogLevel {
  level: HskLevel;
  count: number;
  /** The character list ships with the app or can be downloaded. */
  available: boolean;
}

const listedCounts = () => {
  const counts = new Map<HskLevel, number>();
  for (const value of Object.values(catalog().levels)) {
    if (!isHskLevel(value)) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
};

const counts = listedCounts();

export const BUNDLED_LEVEL: HskLevel = 1;

const installablePack = (level: HskLevel) => {
  if (level === BUNDLED_LEVEL) return true;
  return level >= 2 && level <= 6 && (counts.get(level) ?? 0) > 0;
};

export const catalogLevels: CatalogLevel[] = ([1, 2, 3, 4, 5, 6] as const).map((level) => {
  const listed = counts.get(level) ?? 0;
  if (listed > 0) return { level, count: listed, available: installablePack(level) };
  return { level, count: 0, available: false };
});

export const catalogLevel = (level: HskLevel): CatalogLevel => {
  const found = catalogLevels.find((row) => row.level === level);
  if (!found) throw new Error(`HSK ${level} no está en el catálogo.`);
  return found;
};

export const charactersOfLevel = (level: number): string[] => {
  const { levels } = catalog();
  return Object.keys(levels).filter(char => levels[char] === level);
};

export const characterLevel = (char: string): HskLevel | undefined => {
  const level = catalog().levels[char];
  return isHskLevel(level) ? level : undefined;
};

export function installCharacterLevels(index: { character: string; hsk_level: HskLevel }[], common: { character: string }[]) {
  const levels = Object.fromEntries(index.map(row => [row.character, row.hsk_level]));
  setCatalog(buildCatalog(levels, common.map(row => row.character)));
  const totals = listedCounts();
  for (const row of catalogLevels) {
    row.count = totals.get(row.level) ?? 0;
    row.available = row.count > 0;
  }
}
