import { createEffect } from 'solid-js';
import { wordIdOf, wordItemId } from '@jiayou/learning/items';
import type { ItemId } from '@jiayou/learning/types';
import { findWord, hasLevelWords, levelWords, vocabularyLevels, wordCount } from '../data/vocabulary';
import type { LearningStore } from '../stores/learningStore';
import type { HskLevel } from '../types';
import { waters, type Water } from '../data/waters';
import { loadLevelWords } from './levelPacks';
import { isWordRecalled, recalledWords } from './progressSummary';

export interface LevelMist {
  /** Words recalled on a later day without hints, in Hoy or in any list. */
  recalled: number;
  /** Words seen, the recalled ones included. */
  met: number;
  total: number;
  /** False until the level's words are on the device. Its counts are then unknown. */
  downloaded: boolean;
}

export const levelMist = (level: HskLevel, store: LearningStore): LevelMist => {
  const items = levelWords(level).map((word) => wordItemId(word.id));
  const recalled = items.filter((itemId) => isWordRecalled(itemId, store));
  return {
    recalled: recalled.length,
    met: new Set([...recalled, ...items.filter((itemId) => store.met(itemId))]).size,
    total: wordCount(level),
    downloaded: hasLevelWords(level),
  };
};

/**
 * Puts on the device the levels of words recalled in lists, for the component that shows them. A list
 * can hold words of any level, and only the level's pack says which water a word opens.
 */
export const loadRecalledLevels = (store: LearningStore): void => createEffect(() => {
  if (recalledWords(store).some((itemId) => !findWord(wordIdOf(itemId) ?? ''))) void loadLevelWords(vocabularyLevels).catch(() => {});
});

/** What a session did to one water: words seen for the first time and words recalled for the first time. */
export interface MistLift extends LevelMist { water: Water; newlyMet: number; newlyRecalled: number }

/** The waters a session opened, and where each level stands now. */
export const mistLifts = (met: readonly ItemId[], recalled: readonly ItemId[], store: LearningStore): MistLift[] => {
  const levelsOf = (itemIds: readonly ItemId[]) => itemIds.map((itemId) => findWord(wordIdOf(itemId) ?? '')?.level);
  const [metLevels, recalledLevels] = [levelsOf(met), levelsOf(recalled)];
  return waters.flatMap((water) => {
    const inWater = (level: number | undefined) => level === water.level;
    const [newlyMet, newlyRecalled] = [metLevels.filter(inWater).length, recalledLevels.filter(inWater).length];
    return newlyMet || newlyRecalled ? [{ water, newlyMet, newlyRecalled, ...levelMist(water.level, store) }] : [];
  });
};

/** The first word already opens a visible gap. */
const FIRST_GAP = 0.2;

/** How far a clearing has grown, 0 to 1. Its area follows the share of words. */
export const clearingScale = (words: number, total: number): number =>
  words > 0 && total > 0 ? FIRST_GAP + (1 - FIRST_GAP) * Math.sqrt(Math.min(1, words / total)) : 0;

/** One water of the map: how far its clouds have thinned with words seen, and moved apart with words recalled. */
export interface WaterView { water: Water; thin: number; clear: number }

export const waterView = (water: Water, { met, recalled, total }: Pick<LevelMist, 'met' | 'recalled' | 'total'>): WaterView =>
  ({ water, thin: clearingScale(met, total), clear: clearingScale(recalled, total) });
