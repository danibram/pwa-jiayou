import { render, screen, within } from '@solidjs/testing-library';
import type { DictionaryCharacter } from '@jiayou/content';
import { createSignal } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import CharacterParts from '../src/components/CharacterParts';
import CharacterDetailSheet from '../src/components/CharacterDetailSheet';
import * as hosted from '../src/utils/hostedDictionary';
import { WordOrigins } from '../src/components/origin/CharacterOrigin';
import * as catalog from '../src/data/common';
import { characterExamples } from '../src/data/exampleSentences';
import { characterRecord, indexRowFor, searchCharacters } from '../src/utils/characterSearch';
import * as published from '../src/utils/publishedCharacters';

afterEach(() => { vi.restoreAllMocks(); });

it('uses one published revision for the character, word and phonetic family, including removals', () => {
  const water = { ...indexRowFor('水')!, parts: undefined, shape: undefined, origin: undefined };
  const origin = { type: 'forma' as const, text: 'Una ficha nueva', evolution: {
    reference: '水', descriptions: ['Agua'], images: ['水-bronze'],
  } };
  const pair = { semantic: '氵', hint: 'río publicado', phonetic: '青', reading: 'qīng', strokes: 'sspp' };
  const [rows, publish] = createSignal<DictionaryCharacter[]>([
    { ...water, parts: pair, origin },
    { ...indexRowFor('清')!, parts: pair },
  ]);
  vi.spyOn(catalog, 'publishedCharacterRows').mockImplementation(rows);
  render(() => <>
    <CharacterParts character="水" pinyin="shuǐ" traditional={false} origin={origin} />
    <WordOrigins characters={['水']} />
  </>);
  expect(screen.getByText('río publicado')).toBeVisible();
  expect(screen.getByText('Una ficha nueva')).toBeVisible();
  const family = within(screen.getByRole('region', { name: 'Familia fonética' }));
  expect(family.getByRole('button', { name: /^Abrir 清/ })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Evolución de la escritura' })).toBeVisible();

  publish([{ ...water, shape: { chars: '一二', hints: ['primer trazo', 'otros trazos'], roles: 'vv', strokes: '0111' } }]);
  expect(screen.getByText('primer trazo')).toBeVisible();
  expect(screen.queryByText('río publicado')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Familia fonética' })).toBeNull();
  expect(screen.queryByText('Una ficha nueva')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Evolución de la escritura' })).toBeNull();
  expect(screen.queryByText('Ver cómo evolucionó')).toBeNull();

  publish([water]);
  expect(screen.queryByRole('region', { name: 'Cómo se forma' })).toBeNull();
});

it('shows edited sentences outside HSK and keeps deleted sentences out of the card', () => {
  const sentence = { chinese: '面很好吃。', pinyin: 'Miàn hěn hǎochī.', spanish: 'Los fideos están ricos.' };
  const noodles = indexRowFor('面')!;
  const other = indexRowFor('群')!;
  const [rows, publish] = createSignal<DictionaryCharacter[]>([
    { ...noodles, sentence },
    { ...other, sentence: { chinese: '一群人。', pinyin: 'Yī qún rén.', spanish: 'Un grupo de personas.' } },
  ]);
  vi.spyOn(catalog, 'publishedCharacterRows').mockImplementation(rows);
  expect(characterExamples(noodles, [], [noodles.hsk_level!])[0].phrase.spanish).toBe(sentence.spanish);
  expect(characterExamples(other, [], [1])[0].phrase.spanish).toBe('Un grupo de personas.');
  publish([{ ...noodles, sentence: undefined }, { ...other, sentence: undefined }]);
  expect(characterExamples({ ...noodles, sentence }, [], [noodles.hsk_level!])).toEqual([]);
});

it('keeps old examples and deleted entries out of search after the next publication', () => {
  const card = { ...indexRowFor('爱')!, hsk_level: 1 as const, gloss: undefined, example: undefined, definition: 'querer' };
  const old = { ...card, gloss: 'amor', example: { word: '爱好', pinyin: 'ài hào', es: 'afición' } };
  const removed = { ...card, character: '从' };
  vi.spyOn(catalog, 'publishedCharacterRows').mockReturnValue([card]);
  vi.spyOn(published, 'publishedCharacters').mockReturnValue([card]);
  vi.spyOn(catalog, 'common').mockReturnValue([]);
  expect(characterRecord('爱', [old])?.gloss).toBe('querer');
  expect(characterRecord('爱', [old])?.example).toBeUndefined();
  expect(characterRecord('从', [removed])).toBeUndefined();
  expect(searchCharacters('', [old, removed]).map(row => row.character)).toEqual(['爱']);
});

it('opens notes and examples from an older release that cached only a compact index and separate level cards', async () => {
  const hint = indexRowFor('爱')!;
  const card = {
    ...hint, hsk_level: 1 as const, origin: { type: 'forma' as const, text: 'Nota de la lista guardada' },
    example: { word: '爱屋及乌', pinyin: 'ài wū jí wū', es: 'querer también lo que rodea a alguien' },
  };
  vi.spyOn(hosted, 'usingHostedDictionary').mockReturnValue(true);
  vi.spyOn(hosted, 'ensureCharacterIndex').mockResolvedValue(undefined);
  const loaded = vi.spyOn(hosted, 'hostedCharacters').mockResolvedValue([card]);
  render(() => <CharacterDetailSheet character={hint} onClose={vi.fn()} />);
  expect(await screen.findByText('Nota de la lista guardada')).toBeVisible();
  expect(screen.getByText(card.example.es)).toBeVisible();
  expect(loaded).toHaveBeenCalledWith(1);
});
