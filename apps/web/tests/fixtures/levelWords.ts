// The app ships HSK 1 words only; the other levels download with their pack. Tests that read the whole
// catalog import it from here, which installs every level from the source lists first.
import { catalogWords, installLevelWords, levelWords, vocabularyLevels, type CatalogEntry } from '../../src/data/vocabulary';
import type { HskLevel } from '../../src/types';
import { wordsFor } from './seed';

export const levelSources = { 2: wordsFor(2), 3: wordsFor(3), 4: wordsFor(4), 5: wordsFor(5), 6: wordsFor(6) };

/** Put every HSK level on the device, as if the learner had downloaded them all. */
export const installAllLevelWords = () => {
  for (const [level, raw] of Object.entries(levelSources)) installLevelWords(Number(level) as HskLevel, raw);
};

installAllLevelWords();

export const vocabulary: CatalogEntry[] = catalogWords();
export const vocabularyByLevel = Object.fromEntries(vocabularyLevels.map((level) => [level, levelWords(level)])) as Record<HskLevel, CatalogEntry[]>;
