import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import Vocabulario from '../src/pages/Vocabulario';
import VocabularyReview from '../src/pages/VocabularyReview';
import WordPeekSheet from '../src/components/WordPeekSheet';
import { KEYS } from '../src/persistence/keys';
import { renderWithStore } from './fixtures/learningStore';
import { vocabulary } from './fixtures/levelWords';
import strokes from 'hanzi-writer-data/係.json';

const word = (text: string) => vocabulary.find((entry) => entry.simplified === text)!;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('swaps scripts across words and opens the traditional character used in context', async () => {
  const [entry, select] = createSignal(word('书'));
  const onStrokes = vi.fn();
  render(() => (
    <Vocabulario
      wordId={entry().id}
      onBack={() => {}}
      onStrokes={onStrokes}
      onSelect={() => {}}
      onWrite={() => {}} onPractice={() => {}}
      browse={{ query: '', topic: '', scroll: 0, choosingTopic: false }}
      onBrowse={() => {}}
    />
  ));
  const card = screen.getByRole('group', { name: '书' });
  expect(card).toHaveTextContent('书');
  const animated = vi.fn();
  card.querySelector('svg.relative')!.animate = animated;
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar 書 en grande, chino tradicional' }));
  expect(card).toHaveTextContent('書');
  expect(animated).toHaveBeenCalledOnce();
  expect(card).toHaveAttribute('lang', 'zh-TW');
  expect(localStorage.getItem(KEYS.hanziScript)).toBe('traditional');

  select(word('水'));
  expect(screen.queryByRole('button', { name: /en grande/ })).toBeNull();
  select(word('没关系'));
  const next = screen.getByRole('group', { name: '沒關係' });
  expect(next).toHaveTextContent('沒關係');
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(strokes));
  fireEvent.click(within(next).getByRole('button', { name: /Ver el carácter 係/ }));
  const sheet = within(screen.getByRole('dialog'));
  expect(sheet.getByRole('img', { name: '係' })).toBeTruthy();
  expect(await sheet.findByText('9', { selector: 'dd' })).toBeTruthy();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const reduced = vi.fn();
  next.querySelector('svg.relative')!.animate = reduced;
  fireEvent.click(sheet.getByRole('button', { name: 'Mostrar 系 en grande, chino simplificado' }));
  expect(sheet.getByRole('img', { name: '系' })).toBeTruthy();
  expect(next).toHaveTextContent('没关系');
  expect(reduced).not.toHaveBeenCalled();
  expect(next).toHaveAttribute('lang', 'zh-CN');
  fireEvent.click(sheet.getByRole('button', { name: 'Ver trazos y escribirlo' }));
  expect(onStrokes).toHaveBeenCalledWith('系');
});

it('carries the choice from a quick look to a review without revealing or grading the card', async () => {
  const open = vi.fn();
  const peek = render(() => (
    <WordPeekSheet word={word('学生')} onCharacter={open} onClose={() => {}}>
      <div />
    </WordPeekSheet>
  ));
  fireEvent.click(screen.getByRole('button', { name: /Mostrar 學生 en grande/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Ver el carácter 學' }));
  expect(open).toHaveBeenCalledWith('学');
  peek.unmount();

  const { store } = renderWithStore(() => (
    <VocabularyReview practiceId={word('书').id} resume={false} onBack={() => {}} onStrokes={() => {}} />
  ));
  expect(await screen.findByRole('img', { name: '書' })).toHaveTextContent('書');
  fireEvent.click(screen.getByRole('button', { name: 'Enséñamela' }));
  expect(screen.getByRole('group', { name: '書' })).toHaveTextContent('書');
  fireEvent.click(screen.getByRole('button', { name: /Mostrar 书 en grande/ }));
  expect(screen.getByRole('group', { name: '书' })).toHaveTextContent('书');
  expect(store.events()).toEqual([]);
  expect(localStorage.getItem(KEYS.hanziScript)).toBe('simplified');
});
