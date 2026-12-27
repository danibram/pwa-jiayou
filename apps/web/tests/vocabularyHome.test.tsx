import { fireEvent, screen, within } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { renderWithStore } from './fixtures/learningStore';

vi.mock('../src/components/StrokeCanvas', () => ({ default: () => null }));
vi.mock('../src/utils/strokeData', () => ({ loadStrokeData: async () => null }));

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe('vocabulary home', () => {
  it('opens one topic with a tap and returns to it after viewing a word', async () => {
    localStorage.setItem('hsk-installed-levels', JSON.stringify([1]));
    renderWithStore(() => <App />);
    fireEvent.click(await screen.findByRole('button', { name: /^Explorar/ }));
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    // Familia is a subtopic of Personas y relaciones: the theme opens first, then its chip.
    fireEvent.click(await screen.findByRole('button', { name: /^Personas y relaciones,/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Subtemas' })).getByRole('button', { name: 'Familia' }));
    expect(screen.getByText('Familia', { selector: 'header div' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Practicar \d+ palabras/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Practicar trazos/ })).toBeNull();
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
    fireEvent.click(await screen.findByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('HSK 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Familia', { selector: 'header div' })).toBeTruthy();
    expect(await screen.findByText('爸爸')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Personas y relaciones', { selector: 'header div' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByRole('heading', { name: 'Explorar' })).toBeTruthy();
    expect(localStorage.getItem('jiayou-topics')).toBeNull();
  });
});
