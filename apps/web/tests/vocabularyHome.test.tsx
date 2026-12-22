import { fireEvent, screen, waitFor, within } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasLevelWords, removeLevelWords } from '../src/data/vocabulary';
import Home from '../src/pages/Home';
import App from '../src/App';
import { renderWithStore, testLearningStore } from './fixtures/learningStore';
import { DAY, finish } from './learning/stores/fixtures';
import { createLearningSession } from '../src/stores/learningSessionStore';
import { vocabularyStore } from '../src/stores/vocabularyStore';

vi.mock('../src/components/StrokeCanvas', () => ({ default: () => null }));
vi.mock('../src/utils/strokeData', () => ({ loadStrokeData: async () => null }));

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe('vocabulary home', () => {
  it('reads today from the learning log and offers to continue a session left halfway', async () => {
    localStorage.setItem('hsk-installed-levels', JSON.stringify([1]));
    const { store } = renderWithStore(() => <App />);
    expect(await screen.findByText('10 palabras nuevas')).toBeTruthy();
    expect(screen.getByText(/De HSK 1 · 4 min/)).toBeTruthy();
    expect(screen.getByText('Esta semana aún no has practicado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Aprender 10 palabras' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(store.events()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    // Leaving keeps the lesson; Home counts it and offers the rest of the session.
    expect(await screen.findByRole('button', { name: /^Continuar sesión · Hoy/ }, { timeout: 8000 })).toBeTruthy();
    expect(screen.getByText('Te quedan 10 palabras')).toBeTruthy();
    expect(screen.getByText('Esta semana has practicado 1 día')).toBeTruthy();
    expect(screen.getByText('Hoy has estudiado 1 palabra, 1 nueva')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Continuar sesión · Hoy/ }));
    expect(await screen.findByRole('progressbar', { name: 'Progreso de palabras' })).toHaveAttribute('aria-valuenow', '0.5');
  });

  it.each([[1, false], [5, true]])('welcomes back after %i days of practice, and says the rest can wait only when there is a rest', async (days, rest) => {
    localStorage.setItem('hsk-installed-levels', JSON.stringify([1]));
    let now = Date.UTC(2026, 10, 5, 9);
    const store = testLearningStore({ clock: () => now });
    for (let day = 0; day < days; day++) {
      const session = createLearningSession({ store, mode: 'today', seed: 7 });
      await session.ready;
      await finish(session);
      now += DAY;
    }
    now += 20 * DAY;
    renderWithStore(() => <Home onNavigate={() => {}} />, store);
    const note = await screen.findByText(/^Vuelve con calma/);
    expect(note.textContent!.includes('y el resto puede esperar')).toBe(rest);
    expect(store.previewPlan('today')!.leftOutCounts['work-limit'] > 0).toBe(rest);
  });

  it('lets the user select vocabulary levels like characters', async () => {
    localStorage.setItem('hsk-installed-levels', JSON.stringify([1]));
    renderWithStore(() => <Home onNavigate={() => {}} />);
    const level1 = screen.getByRole('checkbox', { name: /HSK 1,/ });
    const level2 = screen.getByRole('checkbox', { name: /HSK 2,/ });
    expect(level1).toHaveAttribute('aria-checked', 'true');
    expect(level2).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(level2);
    expect(level2).toHaveAttribute('aria-checked', 'true');
    expect(JSON.parse(localStorage.getItem('jiayou-study-lists')!).selectedLists).toEqual(['hsk-1', 'hsk-2']);
    expect(screen.getByText(/De HSK 1 y 2/)).toBeTruthy();
    await waitFor(() => expect(hasLevelWords(2)).toBe(true));
  });

  it('says a checked level is not downloaded instead of claiming every word was seen', async () => {
    localStorage.setItem('hsk-installed-levels', JSON.stringify([1]));
    removeLevelWords(2);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    vocabularyStore.selectLists(['hsk-1', 'hsk-2']);
    try {
      renderWithStore(() => <Home onNavigate={() => {}} />);
      // "No se pudieron" when an earlier test left the app's own download failed.
      expect(await screen.findByRole('alert')).toHaveTextContent(/^(Faltan por|No se pudieron) descargar las palabras de HSK 2\. Se descargarán cuando haya conexión\. Reintentar$/);
      const level2 = screen.getByRole('checkbox', { name: /^HSK 2,/ });
      expect(level2).toHaveAttribute('aria-label', expect.stringMatching(/sin descargar$/));
      expect(level2).toHaveAttribute('aria-checked', 'false');
      // Tapping the chip downloads the level again; it does not drop it from the selection.
      fireEvent.click(level2);
      expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1', 'hsk-2']);
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/^No se pudieron descargar las palabras de HSK 2\./));
      expect(screen.queryByText(/Has visto todas/)).toBeNull();
      expect(screen.queryByText(/Las palabras ya están/)).toBeNull();
    } finally {
      vocabularyStore.reset();
    }
  });

  it('opens one topic with a tap and returns to it after viewing a word', async () => {
    localStorage.setItem('hsk-installed-levels', JSON.stringify([1]));
    renderWithStore(() => <App />);
    fireEvent.click(await screen.findByRole('button', { name: /^Temas/ }));
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    // Familia is a subtopic of Personas y relaciones: the theme opens first, then its chip.
    fireEvent.click(screen.getByRole('button', { name: /^Personas y relaciones,/ }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Subtemas' })).getByRole('button', { name: 'Familia' }));
    expect(screen.getByText('Familia', { selector: 'header div' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Recordar significado ?\d+/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Escribir caracteres ?\d+ caracteres/ })).toBeTruthy();
    fireEvent.click(screen.getByText('爸爸'));
    expect(screen.getByText('HSK 1')).toBeTruthy();
    // A new word shows no status tag: the Aprender button already says it.
    expect(screen.queryByText('nueva')).toBeNull();
    expect(screen.getByRole('button', { name: /^Escuchar$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aprender palabra' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver el carácter 爸, 2 de 2' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver el carácter 爸, 1 de 2' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ver trazos y escribirlo/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('HSK 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Familia', { selector: 'header div' })).toBeTruthy();
    expect(await screen.findByText('爸爸')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Personas y relaciones', { selector: 'header div' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Temas', { selector: 'header div' })).toBeTruthy();
    expect(localStorage.getItem('jiayou-topics')).toBeNull();
  });
});
