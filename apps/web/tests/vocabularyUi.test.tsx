import { fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { sensesText } from '@jiayou/content';
import { createSignal } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Vocabulario from '../src/pages/Vocabulario';
import { initialBrowse, parseScreen } from '../src/screen';
import VocabularyReview from '../src/pages/VocabularyReview';
import { vocabulary } from './fixtures/levelWords';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import { renderWithStore } from './fixtures/learningStore';

vi.mock('../src/utils/levelPacks', async (original) => ({ ...(await original<object>()), saveStudyMedia: async () => [] }));

afterEach(() => {
  vocabularyStore.reset();
  localStorage.clear();
});

describe('vocabulary screens', () => {
  const search = (value: string) => {
    fireEvent.input(screen.getByRole('searchbox'), { target: { value } });
  };

  it('searches by meaning and opens a word', () => {
    const onSelect = vi.fn();
    const [browse, setBrowse] = createSignal({ query: '', topic: '', scroll: 0, choosingTopic: false });
    render(() => <Vocabulario onBack={() => {}} onStrokes={() => {}} onSelect={onSelect} onWrite={() => {}} onPractice={() => {}} browse={browse()} onBrowse={setBrowse} />);
    const word = vocabulary.find((entry) => entry.characters.length > 1)!;
    search(sensesText(word.senses));
    fireEvent.click(screen.getByText(word.simplified));
    expect(onSelect).toHaveBeenCalledWith(word.id);
  });

  it('filters characters outside HSK even when a matching word normally owns the row', async () => {
    const [browse, setBrowse] = createSignal(initialBrowse());
    render(() => <Vocabulario onBack={() => {}} onStrokes={() => {}} onSelect={() => {}} onWrite={() => {}} onPractice={() => {}} browse={browse()} onBrowse={setBrowse} />);
    const toggle = screen.getByRole('button', { name: 'Fuera de HSK', pressed: false });
    setBrowse({ ...browse(), scroll: 760 });
    fireEvent.click(toggle);
    expect(screen.getByText('3850 caracteres')).toBeTruthy();
    expect(browse().scroll).toBe(0);
    search('氢');
    expect(screen.getByText('1 carácter')).toBeTruthy();
    const row = screen.getByRole('button', { name: /^Carácter 氢, .*Fuera de HSK/ });
    expect(within(row).queryByText('Fuera de HSK')).toBeNull();
    fireEvent.click(row);
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText('Fuera de HSK')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(parseScreen({ page: 'vocabulario', browse: browse() })).toMatchObject({ browse: { query: '氢', outsideHsk: true } });
    search('水');
    expect(screen.getByText('Ningún carácter fuera de HSK coincide.')).toBeTruthy();
    search('氢');
    fireEvent.click(toggle);
    expect(screen.getByLabelText('Ver el carácter 氢')).toBeTruthy();
    expect(screen.queryByLabelText(/^Carácter 氢,/)).toBeNull();
    search('荧');
    const character = screen.getByRole('button', { name: /^Carácter 荧,/ });
    expect(within(character).getByText('Fuera de HSK')).toBeTruthy();
  });

  it('offers the word and character from one result', () => {
    const onSelect = vi.fn();
    const [browse, setBrowse] = createSignal({ query: '', topic: '', scroll: 0, choosingTopic: false });
    render(() => <Vocabulario onBack={() => {}} onStrokes={() => {}} onSelect={onSelect} onWrite={() => {}} onPractice={() => {}} browse={browse()} onBrowse={setBrowse} />);
    const word = vocabulary.find((entry) => entry.simplified === '水')!;
    search('水');
    fireEvent.click(screen.getByText('水'));
    expect(onSelect).toHaveBeenCalledWith(word.id);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByLabelText('Ver el carácter 水'));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('lists each character of a word once and opens its sheet', () => {
    const word = vocabulary.find((entry) => entry.simplified === '爸爸')!;
    render(() => (
      <Vocabulario
        onBack={() => {}}
        onStrokes={() => {}}
        wordId={word.id}
        onSelect={() => {}}
        onWrite={() => {}} onPractice={() => {}}
        browse={{ query: '', topic: '', scroll: 0, choosingTopic: false }}
        onBrowse={() => {}}
      />
    ));
    const rows = screen.getAllByRole('button', { name: /^Ver el carácter 爸, [a-zà-ü]/ });
    expect(rows).toHaveLength(1);
    fireEvent.click(rows[0]);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('shows tappable sentences on a one-character word without repeating the character', () => {
    const word = vocabulary.find((entry) => entry.simplified === '喝')!;
    render(() => <Vocabulario onBack={() => {}} onStrokes={() => {}} wordId={word.id} onSelect={() => {}} onWrite={() => {}} onPractice={() => {}} browse={{ query: '', topic: '', scroll: 0, choosingTopic: false }} onBrowse={() => {}} />);
    // The sentence it had comes first; content v4 added two more, with their reading.
    const sentence = screen.getByRole('region', { name: 'En frases' });
    expect(sentence.querySelectorAll('figure').length).toBeGreaterThanOrEqual(2);
    expect(sentence.querySelector('figure')?.textContent).toContain('我想喝水。');
    expect(sentence.querySelector('mark')?.textContent).toBe('喝');
    // The mark is drawn on the buttons themselves: an underline on <mark> does not reach inline-block children.
    expect(within(sentence).getAllByRole('button', { name: '喝 en la frase' })[0].className).toContain('border-b-2');
    expect(within(sentence).getByText('Quiero beber agua.')).toBeTruthy();
    // A one-character word is its own hero: the row below shows its radical and strokes instead of repeating it.
    expect(screen.queryByRole('button', { name: /^Ver el carácter 喝, [a-zà-ü]/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Ver el carácter 喝: radical 口 y trazos$/ })).toBeTruthy();
    // Any character of the sentence opens its drawer.
    fireEvent.click(within(sentence).getAllByRole('button', { name: '水 en la frase' })[0]);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('filters immediately except during IME composition', () => {
    const [browse, setBrowse] = createSignal({ query: '', topic: '', scroll: 0, choosingTopic: false });
    render(() => <Vocabulario onBack={() => {}} onStrokes={() => {}} onSelect={() => {}} onWrite={() => {}} onPractice={() => {}} browse={browse()} onBrowse={setBrowse} />);
    const input = screen.getByRole('searchbox');
    fireEvent.input(input, { target: { value: 'xue' } });
    expect(browse().query).toBe('xue');
    fireEvent.input(input, { target: { value: 'xuesheng' }, isComposing: true });
    expect(browse().query).toBe('xue');
    fireEvent.compositionEnd(input, { target: { value: '学生' } });
    expect(browse().query).toBe('学生');
    expect(screen.getByText('学生')).toBeTruthy();
  });

  it('renders only the current window and scrolls back to the first match', () => {
    const [browse, setBrowse] = createSignal({ query: '', topic: '', scroll: 0, choosingTopic: false });
    render(() => <Vocabulario onBack={() => {}} onStrokes={() => {}} onSelect={() => {}} onWrite={() => {}} onPractice={() => {}} browse={browse()} onBrowse={setBrowse} />);
    const list = screen.getByLabelText('Resultados');
    expect(list.querySelectorAll('button[aria-label^="Guardar "]').length).toBeLessThan(30);
    expect(screen.getByText('爱')).toBeTruthy();
    fireEvent.scroll(list, { target: { scrollTop: 5000 } });
    expect(screen.queryByText('爱')).toBeNull();
    search('爱');
    expect(list.scrollTop).toBe(0);
    expect(screen.getByText('爱')).toBeTruthy();
  });

  it('teaches a new word before asking and saves the lesson', async () => {
    const { store } = renderWithStore(() => <VocabularyReview onBack={() => {}} onStrokes={() => {}} resume={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Enséñamela' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(store.events().map((event) => event.type)).toEqual(['exposure']));
    const session = await store.activeSession('today');
    expect(session?.queue.some((entry) => entry.intent === 'practice')).toBe(true);
  });
});
