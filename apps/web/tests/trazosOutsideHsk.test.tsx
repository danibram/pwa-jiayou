import { screen } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Trazos from '../src/pages/Trazos';
import { renderWithStore } from './fixtures/learningStore';

vi.mock('../src/data/seed', async original => ({
  ...await original<typeof import('../src/data/seed')>(),
  extraWords: (await import('./fixtures/extraWords')).extraWords,
}));
vi.mock('../src/components/StrokeCanvas', () => ({ default: (props: { char: string }) => <div data-testid="canvas">{props.char}</div> }));

afterEach(() => {
  localStorage.clear();
});

describe('strokes outside the studied deck', () => {
  it('opens a character outside HSK with its own dictionary example', async () => {
    const { store } = renderWithStore(() => <Trazos focus={{ kind: 'character', char: '喱' }} onBack={() => {}} />);
    expect(await screen.findByTestId('canvas')).toHaveTextContent('喱');
    expect(screen.getByText(/curry/i)).toBeTruthy();
    store.close();
    expect(screen.queryByText('No hay caracteres en este nivel.')).toBeNull();
  });

  it('opens an HSK character from a level that is not being studied', async () => {
    const { store } = renderWithStore(() => <Trazos focus={{ kind: 'character', char: '咖' }} onBack={() => {}} />);
    expect(await screen.findByTestId('canvas')).toHaveTextContent('咖');
    store.close();
  });
});
