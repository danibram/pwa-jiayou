import { createSignal } from 'solid-js';
import type { HskLevel } from '../types';
import { isHskLevel } from '../utils/parse';
import { characterLevels, commonCharacters } from './seed';

function buildCatalog(levels: Record<string, number>, common: string[]) {
  const other = new Set(common.filter(char => !levels[char]));
  return { levels, other, count: Object.keys(levels).length + other.size };
}

export const publishedOnly = !!import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1';
const [catalog, setCatalog] = createSignal(publishedOnly ? buildCatalog({}, []) : buildCatalog(characterLevels, commonCharacters.map(row => row.character)));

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

export const catalogLevels: CatalogLevel[] = ([1, 2, 3, 4, 5, 6] as const).map((level) => {
  const count = counts.get(level) ?? 0;
  // Keep the learner's saved levels while the published catalog opens.
  return { level, count, available: publishedOnly || count > 0 };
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
