import { fireEvent, screen, waitFor } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';
import { vocabulary } from './fixtures/levelWords';
import { renderWithStore } from './fixtures/learningStore';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('hsk-installed-levels', '[1]');
});

describe('vocabulary browser history', () => {
  it('goes back to Home and forward into the same card of a word review', async () => {
    const { store } = renderWithStore(() => <App />);
    const home = history.state;
    fireEvent.click(await screen.findByRole('button', { name: 'Aprender 10 palabras' }));
    const review = history.state;
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(store.events()).toHaveLength(1));
    const second = (await store.activeSession('today'))!;
    const shown = second.queue[second.position].exposure!.answer.characters;

    window.dispatchEvent(new PopStateEvent('popstate', { state: home }));
    expect(await screen.findByRole('button', { name: /^Continuar sesión · Hoy/ })).toBeInTheDocument();
    window.dispatchEvent(new PopStateEvent('popstate', { state: review }));
    expect(await screen.findByRole('group', { name: shown })).toBeInTheDocument();
    expect(store.events()).toHaveLength(1);
  });

  it('opens a single-word history entry as a session for that word', async () => {
    renderWithStore(() => <App />);
    await screen.findByRole('button', { name: /^Buscar/ });
    window.dispatchEvent(new PopStateEvent('popstate', {
      state: { jiayou: true, screen: { page: 'vocabulary-review', resume: true, practiceId: vocabulary[0].id } },
    }));
    expect(await screen.findByRole('group', { name: vocabulary[0].simplified })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practicar' })).toBeInTheDocument();
  });
});

describe('Temas on mobile', () => {
  const title = (text: string) => screen.findByText(text, { selector: 'header div' });
  const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));

  it('uses the same steps for Back, Forward and Volver, without adding steps for HSK or search', async () => {
    renderWithStore(() => <App />);
    await click(/^Temas/);
    expect(location.pathname).toBe('/temas');
    await click(/^Comida y bebida,/);
    expect(location.pathname).toBe('/temas/comida');
    const list = screen.getByRole('region', { name: 'Resultados' });
    fireEvent.scroll(list, { target: { scrollTop: 304 } });
    await click('Restaurante');
    expect(location.pathname).toBe('/temas/restaurante');
    const depth = history.length;
    await click('HSK 3');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'menú' } });
    expect(history.length).toBe(depth);
    await click(/^菜单,/);
    await click('Volver');
    await title('Restaurante');
    expect(screen.getByRole('searchbox')).toHaveValue('menú');
    expect(screen.getByRole('button', { name: 'HSK 3', pressed: true })).toBeTruthy();
    history.back();
    await title('Comida y bebida');
    await waitFor(() => expect(screen.getByRole('region', { name: 'Resultados' }).scrollTop).toBe(304));
    history.forward();
    await title('Restaurante');
    expect(screen.getByRole('searchbox')).toHaveValue('menú');
    await click('Volver');
    await title('Comida y bebida');
    history.back();
    await title('Temas');
    await click('Volver');
    expect(await screen.findByRole('button', { name: /^Temas/ })).toBeTruthy();
  });

  it('dismisses the list picker before leaving a level and keeps the index in history', async () => {
    renderWithStore(() => <App />);
    await click(/^Temas/);
    await click('HSK 1');
    await click('Guardar 爱 en listas');
    expect(screen.getByRole('dialog')).toBeTruthy();
    history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await title('HSK 1');
    history.back();
    await title('Temas');
    await click(/^Favoritas,/);
    history.back();
    await title('Temas');
  });

  it('walks up the topic hierarchy when a direct link has no in-app predecessor', async () => {
    history.replaceState(null, '', '/temas/restaurante');
    renderWithStore(() => <App />);
    await title('Restaurante');
    const depth = history.length;
    await click('Volver');
    await title('Comida y bebida');
    await click('Volver');
    await title('Temas');
    expect(history.length).toBe(depth);
  });
});
