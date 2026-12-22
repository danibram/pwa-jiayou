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
    expect(screen.getByText(/^Palabras en HSK 1 · Caracteres/)).toBeTruthy();
    view.unmount();

    vocabularyStore.selectLists(['hsk-1', 'hsk-6']);
    page({ query: '爱戴' });
    expect(screen.getByText('爱戴')).toBeTruthy();
    expect(screen.getByText(/^Palabras en HSK 1 y 6 · Caracteres/)).toBeTruthy();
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
});
