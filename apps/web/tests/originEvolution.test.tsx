import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, it } from 'vitest';
import CharacterParts from '../src/components/CharacterParts';
import { originFor } from '../src/components/origin/forms';
import OriginEvolution from '../src/components/origin/OriginEvolution';
import { hskCharacters } from '../src/data/seed';

it('renders every reviewed comparison with its sources and ends on the catalog character', () => {
  const chars = hskCharacters.filter(row => row.origin?.evolution).map(row => row.character);
  expect(chars).toHaveLength(290);
  for (const char of chars) {
    const origin = originFor(char)!;
    const { container, unmount } = render(() => <OriginEvolution origin={origin} />);
    const stages = container.querySelectorAll('[role=img]');
    expect(stages.length).toBeGreaterThanOrEqual(2);
    expect(stages.length).toBeLessThanOrEqual(3);
    expect(stages[stages.length - 1]).toHaveTextContent(char);
    expect(container.querySelector('button')).toBeNull();
    const images = container.querySelectorAll('[style*="mask"]');
    expect(images.length, char).toBe(origin.images.length);
    for (const image of images) expect(image.getAttribute('style')).toMatch(/data:image\/svg\+xml.*%3Csvg/);
    const links = container.querySelectorAll('a');
    expect(links.length).toBe(1 + images.length + Number(!!origin.extra));
    for (const link of links) {
      expect(link.href).toMatch(/^https:/);
      expect(link.textContent).not.toMatch(/undefined|null/);
    }
    unmount();
  }
});

it('distinguishes a dictionary extract, a seal variant and a merged spelling', () => {
  const { unmount } = render(() => <OriginEvolution origin={originFor('串')!} />);
  expect(screen.getByRole('link', { name: /Liushutong/ })).toHaveAttribute('href', expect.stringContaining('串-bigseal.svg'));
  expect(hskCharacters.find(row => row.character === '串')?.origin?.text).toContain('患');
  unmount();
  expect(originFor('胃')?.credits?.['胃-seal']).toMatch(/u3DBDA\.svg$/);
  const { container } = render(() => <OriginEvolution origin={originFor('丑')!} />);
  expect(container.querySelectorAll('.border-l')).toHaveLength(1);
  expect(screen.getByRole('img', { name: 'Tradicional · 醜' })).toBeVisible();
});

it.each(['若', '串', '亮', '歹', '丐', '广', '余', '于'])('separates the first comparison for %s without implying descent', char => {
  render(() => <OriginEvolution origin={originFor(char)!} />);
  const steps = screen.getByRole('group', { name: 'Etapas de la escritura' });
  expect(steps.children[1]).toHaveClass('border-l');
  expect(steps.querySelectorAll('.border-l')).toHaveLength(1);
});

it('links each reproduction to its own record when the source differs from the catalog name', () => {
  const { container, unmount } = render(() => <OriginEvolution origin={originFor('京')!} />);
  const credits = [...container.querySelectorAll('a')].map(link => link.getAttribute('href'));
  expect(credits).toContain('https://commons.wikimedia.org/wiki/File:ACC-j13508.svg');
  expect(credits).toContain('https://commons.wikimedia.org/wiki/File:京-seal.svg');
  unmount();
  const shared = originFor('主')!;
  expect(shared.images).toEqual(['示-oracle', '主-seal']);
  expect(shared.images[0]).toBe(originFor('示')!.images[0]);
  expect(hskCharacters.find(row => row.character === '主')?.origin?.text).toContain('示');
});

it.each([
  ['月', '42.EEB0'], ['心', '42.ECBF'], ['西', '38.E9F8'], ['无', '42.EA06'], ['走', '43.E6CF'],
])('links %s to the correct Academia Sinica inscription', (char, code) => {
  render(() => <OriginEvolution origin={originFor(char)!} />);
  const link = screen.getByRole('link', { name: /Academia Sínica/ });
  expect(new URL(link.getAttribute('href')!).searchParams.get('fontcode')).toBe(code);
});

it('keeps variants distinct from early inscriptions and shows only the verified pair for 伞', () => {
  expect(originFor('歹')?.images).toEqual(['䚟-variant']);
  expect(originFor('亮')?.images).toEqual(['𠅙-variant']);
  expect(originFor('伞')).toMatchObject({ images: [], traditional: '傘' });
  expect(originFor('网')).toMatchObject({ reference: '网', traditional: '網' });
  expect(originFor('干')?.traditional).toBeUndefined();
});

it('opens a static comparison and resets the disclosure on navigation', async () => {
  const [char, open] = createSignal('马');
  render(() => <CharacterParts character={char()} pinyin="mǎ" traditional={false} />);
  const region = within(screen.getByRole('region', { name: 'Origen del carácter' }));
  expect(region.queryByRole('group')).toBeNull();
  fireEvent.click(region.getByRole('button', { name: 'Ver cómo evolucionó', expanded: false }));
  const steps = within(await region.findByRole('group', { name: 'Etapas de la escritura' })).getAllByRole('img');
  for (const [i, label] of [/Hueso/, /Tradicional · 馬/, /Simplificado · 马/].entries()) {
    expect(steps[i]).toHaveAccessibleName(label);
  }
  fireEvent.click(region.getByText('Fuentes'));
  expect(region.getByRole('link', { name: /CUHK/ })).toHaveAttribute('href', expect.stringContaining('word=馬'));
  expect(region.getByRole('link', { name: /Commons/ })).toHaveAttribute('href', expect.stringContaining('馬-oracle.svg'));
  open('门');
  fireEvent.click(screen.getByRole('button', { name: 'Ver cómo evolucionó', expanded: false }));
  expect(await screen.findByRole('img', { name: 'Tradicional · 門' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar evolución' }));
  expect(screen.queryByRole('group', { name: 'Etapas de la escritura' })).toBeNull();
  open('一');
  expect(screen.queryByRole('button', { name: 'Ver cómo evolucionó' })).toBeNull();
});
