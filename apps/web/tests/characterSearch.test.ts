import { describe, expect, it } from 'vitest';
import {
  indexSize,
  characterRecord,
  pinyinSyllableHighlights,
  searchCharacters,
} from '../src/utils/characterSearch';
import { commonCharacters as common } from '../src/data/seed';
import { vocabulary } from './fixtures/levelWords';
import type { HSKCharacter } from '../src/types';

const deviceOnly: HSKCharacter = {
  character: '𡃁',
  traditional: '𡃁',
  pinyin: 'xx',
  definition: '',
  radical: '',
  stroke_count: 16,
  hsk_level: 1,
  general_standard: 0,
  frequency_rank: 0,
};

describe('characterSearch', () => {
  it('returns the full index when the query is empty', () => {
    expect(searchCharacters('', []).length).toBe(indexSize());
    expect(indexSize()).toBe(6500);
  });

  it('covers the vocabulary and keeps general characters out of HSK', () => {
    const all = new Set(searchCharacters('', []).map((row) => row.character));
    expect(vocabulary.flatMap((word) => word.characters).filter((c) => !all.has(c))).toEqual([]);
    expect(new Set(common.map((row) => row.general_standard)).size).toBe(common.length);
    expect(common.filter((row) => row.general_standard <= 3500)).toHaveLength(873);
    for (const row of common) {
      expect(characterRecord(row.character, [])).toMatchObject({ character: row.character, pinyin: row.pinyin });
      expect(characterRecord(row.character, [])?.hsk_level).toBeUndefined();
      const hanzi = row.example!.word.match(/\p{Script=Han}/gu)!;
      expect(hanzi.every((c) => all.has(c))).toBe(true);
      const syllables = row.example!.pinyin.toLowerCase().split(/[, ]+/);
      expect(syllables, row.example!.word).toHaveLength(hanzi.length);
      expect(syllables[hanzi.indexOf(row.character)]).toBe(row.pinyin.toLowerCase());
      expect(row.example!.es.trim()).toBeTruthy();
      expect(row.stroke_count).toBeGreaterThan(0);
    }
  });

  it('finds rare forms and preserves the reading used in the example', () => {
    expect(searchCharacters('𥻗', [])[0]).toMatchObject({ character: '𥻗', pinyin: 'chá' });
    expect(searchCharacters('cocinar a fuego lento', []).some((r) => r.character === '㸆')).toBe(true);
    expect(characterRecord('徵', [])?.example).toMatchObject({ word: '宫商角徵羽', pinyin: 'gōng shāng jué zhǐ yǔ' });
    expect(characterRecord('綮', [])).toMatchObject({ pinyin: 'qìng', example: { word: '肯綮' } });
    expect(characterRecord('蘧', [])?.example).toMatchObject({ word: '蘧然觉', pinyin: 'qú rán jué' });
    expect(characterRecord('敷', [])?.example).toMatchObject({ word: '敷衍', pinyin: 'fū yan' });
  });

  it('finds secondary senses and ranks a literal match before a traditional variant', () => {
    expect(searchCharacters('pulir jade', []).some((row) => row.character === '琢')).toBe(true);
    expect(searchCharacters('cuchara', []).some((row) => row.character === '匙')).toBe(true);
    expect(searchCharacters('著', []).map((row) => row.character)).toEqual(['著', '着']);
    expect(characterRecord('芦', [])).toMatchObject({ pinyin: 'lu', example: { word: '葫芦' } });
    expect(characterRecord('旬', [])?.example).toMatchObject({ word: '上旬', es: 'primeros diez días del mes' });
    expect(searchCharacters('ámbar', []).some((row) => row.character === '琥')).toBe(true);
  });

  it('keeps the readings and examples of HSK 4 to 6 aligned, including neutral tones', () => {
    for (const row of searchCharacters('', [])) {
      if (!row.hsk_level || row.hsk_level < 4) continue;
      const { word, pinyin, es } = row.example!;
      const position = [...word].indexOf(row.character);
      expect(position, row.character).toBeGreaterThanOrEqual(0);
      expect(es.trim(), word).toBeTruthy();
      const reading = pinyin.toLowerCase().split(' ')[position];
      if (reading !== row.pinyin.toLowerCase()) {
        expect(row.definition, word).toContain('tono neutro');
        expect(row.pinyin.normalize('NFD').replace(/\p{M}/gu, ''), word).toBe(reading);
      }
    }
  });

  it('finds by simplified hanzi', () => {
    const hits = searchCharacters('饭', []);
    expect(hits.some((h) => h.character === '饭')).toBe(true);
  });

  it('finds by toneless pinyin', () => {
    const hits = searchCharacters('wei', []);
    expect(hits.some((h) => h.character === '为')).toBe(true);
  });

  it('finds by Spanish meaning, ignoring accents', () => {
    expect(searchCharacters('agua', []).some((h) => h.character === '水')).toBe(true);
    expect(searchCharacters('AGUA', []).some((h) => h.character === '水')).toBe(true);
  });

  it('includes device-only characters not in the index', () => {
    const hits = searchCharacters('𡃁', [deviceOnly]);
    expect(hits).toEqual([deviceOnly]);
  });

  it('highlights syllables that overlap the toneless query', () => {
    expect(pinyinSyllableHighlights('wèi', 'wei')).toEqual([true]);
    expect(pinyinSyllableHighlights('wéi, wèi', 'wei')).toEqual([true, true]);
    expect(pinyinSyllableHighlights('wèi', 'w')).toEqual([true]);
    expect(pinyinSyllableHighlights('wèi', '饭')).toEqual([]);
  });
});

it('knows the stroke count before downloading a level', () => {
  expect(characterRecord('龙', [])).toMatchObject({ traditional: '龍', stroke_count: 5, hsk_level: 5 });
});
