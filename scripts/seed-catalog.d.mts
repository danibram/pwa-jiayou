import type { ContentSnapshot, DictionaryRelease } from '@jiayou/content';

export const seedPath: string;
export function readSeed(path?: string): ContentSnapshot;
export function readSeedVersion(path?: string): Omit<DictionaryRelease, 'manifest'>;
export function legacyVocabulary(snapshot?: ContentSnapshot): {
  words: string[];
  examples: Record<string, import('@jiayou/content').VocabularyExample>;
};
