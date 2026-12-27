import type { HSKCharacter } from '@jiayou/content';
import { snapshot } from 'virtual:jiayou-seed';

export const hskCharacters = snapshot.characters.filter((row): row is HSKCharacter => !!row.hsk_level);
export const commonCharacters = snapshot.characters.filter(row => !row.hsk_level);
export const characterLevels = Object.fromEntries(hskCharacters.map(row => [row.character, row.hsk_level]));
export const firstWords = snapshot.vocabulary.filter(word => word.level === 1 && !word.retired);
export const extraWords = snapshot.vocabulary.filter(word => !word.level && !word.retired);
