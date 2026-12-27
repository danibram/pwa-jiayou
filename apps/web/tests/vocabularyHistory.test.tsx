import { fireEvent, screen, waitFor, within } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';
import { characterStore } from '../src/stores/characterStore';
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
    fireEvent.click(await screen.findByRole('button', { name: /^Empezar HSK 1/ }));
    const review = history.state;
    fireEvent.click(await screen.findByRole('button', { name: 'Enséñamela' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(store.events()).toHaveLength(1));
    const second = (await store.activeSessions())[0]!;
    const shown = second.queue[second.position].exposure!.answer.characters;

    window.dispatchEvent(new PopStateEvent('popstate', { state: home }));
    expect(await screen.findByRole('button', { name: /^Seguir donde lo dejaste, Hoy/ }, { timeout: 8000 })).toBeInTheDocument();
    window.dispatchEvent(new PopStateEvent('popstate', { state: review }));
    expect(await screen.findByRole('img', { name: shown })).toBeInTheDocument();
    expect(store.events()).toHaveLength(1);
  });

  it('opens a single-word history entry as a session for that word', async () => {
    renderWithStore(() => <App />);
    await screen.findByRole('button', { name: /^Buscar/ });
    window.dispatchEvent(new PopStateEvent('popstate', {
      state: { jiayou: true, screen: { page: 'vocabulary-review', resume: true, practiceId: vocabulary[0].id } },
    }));
    fireEvent.click(await screen.findByRole('button', { name: 'Enséñamela' }));
    expect(screen.getByRole('group', { name: vocabulary[0].simplified })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practicar' })).toBeInTheDocument();
  });
});

describe('Temas on mobile', () => {
  const title = (text: string) => screen.findByText(text, { selector: 'header div, h1' });
  const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }));

  it('uses the same steps for Back, Forward and Volver, without adding steps for HSK or search', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    expect(location.pathname).toBe('/temas');
    await click(/^Comida y bebida,/);
    expect(location.pathname).toBe('/temas/comida');
    const list = screen.getByRole('region', { name: 'Resultados' });
    fireEvent.scroll(list, { target: { scrollTop: 304 } });
    await click('Filtros');
    await click('Alimentos');
    expect(location.pathname).toBe('/temas/alimentos');
    const depth = history.length;
    await click('HSK 3');
    await click('Filtros');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'pan' } });
    expect(history.length).toBe(depth);
    await click(/^面包,/);
    await click('Volver');
    await title('Alimentos');
    expect(screen.getByRole('searchbox')).toHaveValue('pan');
    expect(screen.getByRole('button', { name: 'HSK 3', pressed: true })).toBeTruthy();
    history.back();
    await title('Comida y bebida');
    await waitFor(() => expect(screen.getByRole('region', { name: 'Resultados' }).scrollTop).toBe(304));
    history.forward();
    await title('Alimentos');
    expect(screen.getByRole('searchbox')).toHaveValue('pan');
    await click('Volver');
    await title('Comida y bebida');
    history.back();
    await title('Explorar');
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
    history.back();
    expect(await screen.findByRole('button', { name: 'Opciones' })).toBeTruthy();
  });

  it('dismisses the list picker before leaving a word and keeps the index in history', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    await click(/^Comida y bebida,/);
    await click(/^菜,/);
    await click('Guardar en una lista');
    expect(screen.getByRole('dialog')).toBeTruthy();
    history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await title('Palabra');
    history.back();
    await title('Comida y bebida');
    history.back();
    await title('Explorar');
    fireEvent.click(screen.getByRole('radio', { name: 'Listas' }));
    await click(/^Favoritas,/);
    await title('Favoritas');
    history.back();
    await title('Explorar');
    // The index comes back on the part it was left on.
    expect(screen.getByRole('radio', { name: 'Listas' })).toBeChecked();
  });

  it('opens a subtopic from its theme in the index, and Volver finds the theme still open', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    await click('Ver lo que hay en Comida y bebida');
    await click(/^Restaurante,/);
    await title('Restaurante');
    expect(screen.getByText('En Comida y bebida')).toBeTruthy();
    await click('Volver');
    await title('Explorar');
    expect(screen.getByRole('button', { name: 'Ver lo que hay en Comida y bebida' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /^Restaurante,/ })).toBeTruthy();
  });

  it('offers the whole theme first when it expands', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    await click('Ver lo que hay en Comida y bebida');
    const inside = within(screen.getByRole('list', { name: 'Comida y bebida' }));
    expect(inside.getAllByRole('button')[0]).toHaveAccessibleName(/^Todas las palabras de Comida y bebida,/);
    fireEvent.click(inside.getAllByRole('button')[0]);
    await title('Comida y bebida');
    expect(screen.getByRole('button', { name: /^Practicar \d+ palabras/ })).toBeTruthy();
  });

  it('opens the whole theme from "Todas" in a subtopic opened from the index', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    await click('Ver lo que hay en Comida y bebida');
    await click(/^Restaurante,/);
    await title('Restaurante');
    await click('Filtros');
    await click('Bebidas');
    await title('Bebidas');
    await click('Todas');
    await title('Comida y bebida');
    await click('Volver');
    await title('Explorar');
  });

  it('lets the learner clear a subtopic and a level with the filters closed', async () => {
    history.replaceState(null, '', '/temas/alimentos');
    renderWithStore(() => <App />);
    await title('Alimentos');
    await click('Filtros');
    await click('HSK 3');
    fireEvent.keyDown(screen.getByRole('button', { name: 'HSK 3' }), { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Filtros', expanded: false })).toHaveFocus();
    const active = within(screen.getByRole('group', { name: 'Filtros activos' }));
    fireEvent.click(active.getByRole('button', { name: 'HSK 3' }));
    fireEvent.click(active.getByRole('button', { name: 'Quitar Alimentos' }));
    await title('Comida y bebida');
    expect(screen.queryByRole('group', { name: 'Filtros activos' })).toBeNull();
  });

  it('finds a list that is still empty, and moves between the parts with the arrows', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    fireEvent.keyDown(await screen.findByRole('radio', { name: 'Temas' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'Listas' })).toBeChecked();
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Listas' })).toHaveFocus());
    await click('Buscar un tema o una lista');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'favor' } });
    expect(await screen.findByRole('button', { name: /^Favoritas,/ })).toBeTruthy();
  });

  it('lists all six HSK levels and keeps the HSK tab when returning from a level', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    fireEvent.click(await screen.findByRole('radio', { name: 'HSK' }));
    const levels = within(screen.getByRole('list', { name: 'Niveles' }));
    for (const level of [1, 2, 3, 4, 5, 6]) {
      expect(levels.getByText(`HSK ${level}`)).toBeVisible();
    }
    expect(levels.getByText('En mi plan')).toBeVisible();
    expect(levels.getByText('2500 palabras · 970 caracteres')).toBeVisible();
    await click(/^HSK 6,/);
    expect(screen.getByText('Practicar aquí no añade HSK 6 a tu plan.')).toBeVisible();
    expect(await screen.findByText(/^2500 palabras/)).toBeVisible();
    history.back();
    await title('Explorar');
    expect(screen.getByRole('radio', { name: 'HSK' })).toBeChecked();
  });

  it('returns to the HSK tab from a direct level link', async () => {
    history.replaceState(null, '', '/temas/level-3');
    renderWithStore(() => <App />);
    await title('HSK 3');
    await click('Volver');
    await title('Explorar');
    expect(screen.getByRole('radio', { name: 'HSK' })).toBeChecked();
  });

  it('shows Verbos in Temas and opens the same group from search', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    const themes = within(await screen.findByRole('list', { name: 'Temas' }));
    expect(themes.getByRole('button', { name: /^Verbos,/ })).toBeVisible();
    expect(screen.queryByText('Etiquetas')).toBeNull();
    await click('Buscar un tema o una lista');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'verbos' } });
    await click(/^Verbos,/);
    await title('Verbos');
    expect(location.pathname).toBe('/temas/verbos');
    expect(await screen.findByRole('button', { name: /^吃,/ })).toBeVisible();
  });

  it('finds a subtopic by name, and takes the text to the word search', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    await click('Buscar un tema o una lista');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'clasif' } });
    expect(await screen.findByRole('button', { name: /^Clasificadores, Gramática y uso,/ })).toBeTruthy();
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'amar' } });
    await click('Buscar "amar" en palabras y caracteres');
    await title('Buscar');
    expect(screen.getByRole('searchbox')).toHaveValue('amar');
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
    history.back();
    await title('Explorar');
    expect(screen.getByRole('searchbox')).toHaveValue('amar');
  });

  it('opens the search from its button, and the cross clears it and gives the button back', async () => {
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    const label = 'Buscar un tema o una lista';
    await click(label);
    const field = () => screen.getByRole('searchbox', { name: label });
    expect(field()).toHaveFocus();
    fireEvent.input(field(), { target: { value: 'clasif' } });
    expect(await screen.findByRole('list', { name: 'Temas y listas encontrados' })).toBeTruthy();
    // Emptying it by hand keeps it open, to type something else.
    fireEvent.input(field(), { target: { value: '' } });
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Temas y listas encontrados' })).toBeNull());
    expect(field()).toHaveFocus();

    fireEvent.input(field(), { target: { value: 'clasif' } });
    await click('Cerrar búsqueda');
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Temas y listas encontrados' })).toBeNull();
    expect(screen.getByRole('button', { name: label })).toHaveFocus();
    expect(screen.getByRole('button', { name: /^Comida y bebida,/ })).toBeTruthy();

    await click(label);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('offers what was practised last, with its level filter', async () => {
    localStorage.setItem('jiayou-recent-groups', JSON.stringify(['comida~23', 'my-favorites', 'level-2', 'un-tema-borrado', 'casa~abc']));
    renderWithStore(() => <App />);
    await click(/^Explorar/);
    expect(await screen.findByRole('heading', { name: 'Practicado hace poco' })).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'Listas' }));
    const lists = within(screen.getByRole('group', { name: 'Practicado hace poco' }));
    expect(lists.getAllByRole('button')).toHaveLength(1);
    expect(lists.getByRole('button', { name: 'Favoritas' })).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'HSK' }));
    const levels = within(screen.getByRole('group', { name: 'Practicado hace poco' }));
    expect(levels.getByRole('button', { name: 'HSK 2' })).toBeVisible();
    fireEvent.click(screen.getByRole('radio', { name: 'Temas' }));
    const recent = within(await screen.findByRole('group', { name: 'Practicado hace poco' }));
    expect(recent.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(recent.getByRole('button', { name: 'Comida y bebida · HSK 2, 3' }));
    await title('Comida y bebida');
    expect(screen.getByRole('button', { name: 'HSK 3', pressed: true })).toBeTruthy();
  });

  it('walks up the topic hierarchy when a direct link has no in-app predecessor', async () => {
    history.replaceState(null, '', '/temas/restaurante');
    renderWithStore(() => <App />);
    await title('Restaurante');
    const depth = history.length;
    await click('Volver');
    await title('Comida y bebida');
    await click('Volver');
    await title('Explorar');
    expect(history.length).toBe(depth);
  });
});

describe('the section menu', () => {
  const title = (text: string) => screen.findByText(text, { selector: 'header div, h1' });
  const menu = () => screen.queryByRole('navigation', { name: 'Secciones' });
  const open = async (name: RegExp) => fireEvent.click(within(await screen.findByRole('navigation', { name: 'Secciones' })).getByRole('button', { name }));

  it('goes back to Hoy from any section, however many were opened', async () => {
    renderWithStore(() => <App />);
    await open(/^Explorar/);
    await title('Explorar');
    const depth = history.length;
    await open(/^Progreso$/);
    await screen.findByRole('main', { name: 'Mi jardín' });
    expect(within(menu()!).getAllByRole('button').map(button => button.textContent)).toEqual(['Hoy', 'Explorar', 'Trazos', 'Buscar', 'Progreso']);
    await open(/^Buscar/);
    await title('Buscar');
    await open(/^Explorar/);
    await title('Explorar');
    expect(history.length).toBe(depth);
    expect(within(menu()!).getByRole('button', { current: 'page' })).toHaveTextContent('Explorar');
    history.back();
    expect(await screen.findByRole('button', { name: 'Opciones' })).toBeTruthy();
    expect(within(menu()!).getByRole('button', { current: 'page' })).toHaveTextContent('Hoy');
  });

  it('goes back to Hoy from a section opened above a topic', async () => {
    renderWithStore(() => <App />);
    await open(/^Explorar/);
    fireEvent.click(await screen.findByRole('button', { name: /^Comida y bebida,/ }));
    await title('Comida y bebida');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'zzzz' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Buscar en palabras y caracteres' }));
    await title('Buscar');
    await open(/^Explorar/);
    await title('Explorar');
    history.back();
    expect(await screen.findByRole('button', { name: 'Opciones' })).toBeTruthy();
    expect(location.pathname).toBe('/');
  });

  it('goes back to the topic from a search opened above it', async () => {
    renderWithStore(() => <App />);
    await open(/^Explorar/);
    fireEvent.click(await screen.findByRole('button', { name: /^Comida y bebida,/ }));
    await title('Comida y bebida');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'zzzz' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Buscar en palabras y caracteres' }));
    await title('Buscar');
    history.back();
    await title('Comida y bebida');
    expect(screen.getByRole('searchbox')).toHaveValue('zzzz');
  });

  it('still opens Hoy when the browser has dropped the entries below', async () => {
    history.replaceState({ jiayou: true, screen: { page: 'progreso' }, previous: 'vocabulary-review', depth: 9999 }, '', '/progreso');
    renderWithStore(() => <App />);
    await screen.findByRole('main', { name: 'Mi jardín' });
    await open(/^Hoy$/);
    expect(await screen.findByRole('button', { name: 'Opciones' })).toBeTruthy();
  });

  it('loads every level when Temas opens from Buscar', async () => {
    history.replaceState(null, '', '/palabras');
    renderWithStore(() => <App />);
    await title('Buscar');
    await open(/^Explorar/);
    fireEvent.click(await screen.findByRole('button', { name: 'Buscar un tema o una lista' }));
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'hsk 6' } });
    fireEvent.click(await screen.findByRole('button', { name: /^HSK 6,/ }));
    expect(await screen.findByText(/^2500 palabras/)).toBeTruthy();
  });

  it('leaves the screen to a topic, a session and the settings', async () => {
    characterStore.selectLevels([1]);
    renderWithStore(() => <App />);
    await open(/^Explorar/);
    fireEvent.click(await screen.findByRole('button', { name: /^Comida y bebida,/ }));
    await title('Comida y bebida');
    expect(menu()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    await title('Explorar');
    await open(/^Trazos/);
    // Starting a writing session hides the menu.
    await title('Trazos');
    expect(menu()).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /^Practicar trazos ?\d/ }));
    await waitFor(() => expect(menu()).toBeNull());
    fireEvent.click(await screen.findByRole('button', { name: 'Volver' }));
    await title('Trazos');
    await open(/^Hoy/);
    // Asking for a role among 174 characters is slow enough to use up the wait on a busy machine.
    await waitFor(() => expect(location.pathname).toBe('/'));
    fireEvent.click(await screen.findByRole('button', { name: 'Opciones' }));
    await title('Opciones');
    expect(menu()).toBeNull();
    expect(screen.getByRole('radiogroup', { name: 'Aspecto' })).toBeTruthy();
    // A part of Opciones goes back to it, and from there to Hoy.
    fireEvent.click(screen.getByRole('button', { name: /^Voz/ }));
    await title('Voz');
    expect(location.pathname).toBe('/opciones/voz');
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    await title('Opciones');
  });
});
