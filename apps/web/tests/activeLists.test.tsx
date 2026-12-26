import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, describe, expect, it } from 'vitest';
import Vocabulario from '../src/pages/Vocabulario';
import CharacterDetailSheet from '../src/components/CharacterDetailSheet';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import { characterOrWordStub } from '../src/utils/wordCharacter';
import { vocabulary } from './fixtures/levelWords';

// Search uses the study plan. Topics can use every installed level.

const word = (simplified: string) => vocabulary.find((entry) => entry.simplified === simplified)!;

const page = (browse: { query?: string; topic?: string; wordId?: string }) =>
  render(() => (
    <Vocabulario
      onBack={() => {}}
      onStrokes={() => {}}
      wordId={browse.wordId}
      onSelect={() => {}}
      onWrite={() => {}} onPractice={() => {}}
      browse={{ query: browse.query ?? '', topic: browse.topic ?? '', scroll: 0, choosingTopic: false }}
      onBrowse={() => {}}
    />
  ));

afterEach(() => vocabularyStore.reset());

describe('vocabulary scope', () => {
  it('searches the checked lists, and says which ones', () => {
    expect(word('爱戴').level).toBe(6);
    vocabularyStore.selectLists(['hsk-1']);
    const view = page({ query: '爱戴' });
    expect(screen.queryByText('爱戴')).toBeNull();
    expect(screen.getByText(/^0 palabras en HSK 1$/)).toBeTruthy();
    view.unmount();

    vocabularyStore.selectLists(['hsk-1', 'hsk-6']);
    page({ query: '爱戴' });
    expect(screen.getByText('爱戴')).toBeTruthy();
    expect(screen.getByText(/^1 palabra en HSK 1 y 6$/)).toBeTruthy();
  });

  it.each(['龙', '龍', 'lóng', 'dragón'])('finds 龙 outside the studied levels with %s', (query) => {
    vocabularyStore.selectLists(['hsk-1']);
    page({ query });
    fireEvent.click(screen.getByLabelText(/^Carácter 龙,/));
    expect(screen.getByRole('dialog')).toHaveTextContent('dragón');
    expect(vocabularyStore.studiedLevels()).toEqual([1]);
  });

  it('keeps both readings and a single character shortcut for 还', () => {
    vocabularyStore.selectLists(['hsk-2', 'hsk-3']);
    page({ query: '还' });
    expect(screen.getAllByLabelText(/^还, /)).toHaveLength(2);
    expect(screen.getAllByLabelText('Ver el carácter 还')).toHaveLength(1);
  });

  it('includes words from inactive levels in a topic', () => {
    vocabularyStore.selectLists(['hsk-1']);
    page({ topic: 'comida', query: '熬' });
    expect(screen.getByText('熬')).toBeTruthy();
    expect(vocabularyStore.studiedLevels()).toEqual([1]);
  });

  it('opens a word without activating its level', () => {
    vocabularyStore.selectLists(['hsk-1']);
    page({ wordId: word('爱戴').id });
    expect(screen.queryByRole('region', { name: 'Significados' })).toBeTruthy();
    expect(vocabularyStore.studiedLevels()).toEqual([1]);
  });

  it('fills the character drawer from the checked lists only', () => {
    vocabularyStore.selectLists(['hsk-1']);
    const char = characterOrWordStub('爱', [])!;
    render(() => <CharacterDetailSheet character={char} onClose={() => {}} onOpenWord={() => {}} />);
    const dialog = screen.getByRole('dialog');
    // 爱 is HSK 1; 爱戴 (HSK 6) and 爱情 (HSK 4) use it but are off.
    expect(dialog.textContent).toContain('爱');
    expect(dialog.textContent).not.toContain('爱戴');
    expect(dialog.textContent).not.toContain('爱情');
  });

  it('shows a phrase with its reading and meaning for the selected character', () => {
    vocabularyStore.selectLists(['hsk-1']);
    render(() => <CharacterDetailSheet character={characterOrWordStub('喝', [])!} onClose={() => {}} />);
    const example = screen.getByRole('region', { name: 'En una frase' });
    expect(example).toHaveTextContent('你想喝什么？');
    expect(example).toHaveTextContent('¿Qué quieres beber?');
    expect(example.querySelector('[lang="zh-Latn-pinyin"]')).toHaveTextContent('hē');
  });

  it('does not use a sentence about length to teach zhǎng', () => {
    vocabularyStore.selectLists(['hsk-2']);
    const char = characterOrWordStub('长', [])!;
    render(() => <CharacterDetailSheet character={char} onClose={() => {}} />);
    const example = screen.getByRole('region', { name: 'En una frase' });
    expect(example).toHaveTextContent('你长大了想做什么？');
    expect(example).not.toHaveTextContent('cháng');
    expect(example.querySelector('summary')).toBeNull();
    vocabularyStore.selectLists(['hsk-2', 'hsk-3']);
    expect(example).toHaveTextContent('zhǎng');
    expect(example.querySelector('summary')).toHaveTextContent('Otra frase · HSK 3');
    expect(example.querySelector('details')).toHaveTextContent('zhǎng');
  });

  it('only adds a higher-level example to the word when that list is active', () => {
    vocabularyStore.selectLists(['hsk-1']);
    page({ wordId: word('喝').id });
    const sentences = screen.getByRole('region', { name: 'En frases' });
    expect(sentences).not.toHaveTextContent('HSK 2');
    vocabularyStore.selectLists(['hsk-1', 'hsk-2']);
    const last = sentences.querySelector('figure:last-child');
    expect(last).toHaveTextContent('HSK 2');
    expect(last?.querySelector('mark')).toHaveTextContent('喝');
    vocabularyStore.selectLists(['hsk-1']);
    expect(sentences).not.toHaveTextContent('HSK 2');
  });

  it.each(['弹', '针对', '一丝不苟'])('shows the example from the open word %s even outside the plan', (text) => {
    vocabularyStore.selectLists(['hsk-1']);
    const entry = word(text);
    const sentence = entry.examples![0];
    render(() => <CharacterDetailSheet character={characterOrWordStub(text[0], [])!} currentWord={entry} onClose={() => {}} />);
    const example = screen.getByRole('region', { name: 'En una frase' });
    expect(example).toHaveTextContent(sentence.chinese);
    expect(example).toHaveTextContent(sentence.spanish);
    expect(example.querySelector('[lang="zh-Latn-pinyin"]')).toBeTruthy();
    expect(vocabularyStore.studiedLevels()).toEqual([1]);
  });
});
