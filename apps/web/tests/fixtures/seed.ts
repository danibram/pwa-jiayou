import { snapshot } from 'virtual:jiayou-seed';
import type { HSKCharacter } from '@jiayou/content';

export const rawWords = snapshot.vocabulary.filter(word => !word.retired);
export const wordsFor = (level: number) => rawWords.filter(word => word.level === level);
export const cardsFor = (level: number) => snapshot.characters.filter((row): row is HSKCharacter => row.hsk_level === level);
export const packBody = (level: number, url = '') => JSON.stringify(url.includes('/words.json') ? wordsFor(level) : cardsFor(level));
