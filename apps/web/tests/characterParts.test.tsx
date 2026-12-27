import { fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, it, vi } from 'vitest';
import strokes from 'hanzi-writer-data/请.json';
import field from 'hanzi-writer-data/场.json';
import trees from 'hanzi-writer-data/森.json';
import { originFor } from '../src/components/origin/forms';
import { hskCharacters as catalog } from '../src/data/seed';
import CharacterDetailSheet from '../src/components/CharacterDetailSheet';
import CharacterParts from '../src/components/CharacterParts';
import { indexRowFor } from '../src/utils/characterSearch';

const data = Object.fromEntries(catalog.flatMap(row => row.parts ? [[row.character, row.parts] as const] : []));
const shapes = Object.fromEntries(catalog.flatMap(row => row.shape ? [[row.character, row.shape] as const] : []));

vi.mock('../src/utils/strokeData', async (importOriginal) => ({
  ...await importOriginal<typeof import('../src/utils/strokeData')>(),
  loadStrokeData: async (char: string) => {
    if (char === '请') return strokes;
    if (char === '场') return field;
    if (char === '森') return trees;
    throw new Error('offline');
  },
}));

const formation = () => screen.getByRole('region', { name: 'Cómo se forma' });
const family = () => screen.getByRole('region', { name: 'Familia fonética' });

it('draws the two roles in the sheet and follows the full form of a component', async () => {
  const open = vi.fn();
  render(() => <CharacterDetailSheet character={indexRowFor('请')!} onClose={() => {}} onOpenCharacter={open} />);
  expect(formation()).toHaveTextContent('habla');
  expect(formation()).toHaveTextContent('cambia el tono');
  await waitFor(() => expect(formation().querySelectorAll('g[transform] > path')).toHaveLength(10));
  expect([...formation().querySelectorAll('g[transform] > path')].map((path) => path.getAttribute('fill'))).toEqual([
    ...Array(2).fill('rgb(var(--jade))'), ...Array(8).fill('rgb(var(--seal))'),
  ]);
  fireEvent.click(within(formation()).getByText('讠'));
  expect(open).toHaveBeenLastCalledWith('言');
  fireEvent.click(within(formation()).getByText('青'));
  expect(open).toHaveBeenLastCalledWith('青');
  expect(screen.getByRole('region', { name: 'Radical' })).toBeVisible();
});

it('orders related characters by syllable and tone and refreshes the same sheet on navigation', () => {
  const [char, open] = createSignal('请');
  render(() => <CharacterDetailSheet character={indexRowFor(char())!} onClose={() => {}} onOpenCharacter={open} />);
  const sheet = screen.getByRole('dialog');
  sheet.scrollTop = 300;
  const labels = within(family()).getAllByRole('button').map((button) => button.getAttribute('aria-label'));
  expect(labels).toHaveLength(7);
  expect(labels.slice(0, 3)).toEqual([expect.stringContaining('清, qīng'), expect.stringContaining('情, qíng'), expect.stringContaining('晴, qíng')]);
  expect(within(family()).queryByText('请')).toBeNull();
  fireEvent.click(within(family()).getByText('清'));
  expect(sheet.scrollTop).toBe(0);
  expect(formation()).toHaveTextContent('agua');
  expect(formation()).toHaveTextContent('mismo tono');
  expect(within(family()).getByText('请')).toBeVisible();
  fireEvent.click(within(family()).getByText('睛'));
  expect(formation()).toHaveTextContent('Hoy se pronuncian distinto');
  fireEvent.click(within(formation()).getByText('青'));
  expect(formation()).toHaveTextContent('Pieza gráfica');
  expect(formation()).not.toHaveTextContent('Pista de sonido');
  expect(within(family()).getAllByRole('button')).toHaveLength(8);
});

it('keeps the simplified analysis explicit and legible without stroke data', async () => {
  render(() => <CharacterParts character="说" pinyin="shuō" traditional />);
  expect(formation()).toHaveTextContent('En simplificado · 说');
  await waitFor(() => expect(formation().querySelector('text')).toHaveTextContent('说'));
  expect(formation()).toHaveTextContent('讠');
  expect(formation().querySelector('g[transform] > path')).toBeNull();
});

it('shows visible components without promoting a rejected sound, while keeping derivatives', () => {
  render(() => <CharacterParts character="家" pinyin="jiā" traditional={false} />);
  expect(formation()).toHaveTextContent('techo');
  expect(formation()).toHaveTextContent('cerdo');
  expect(formation()).not.toHaveTextContent('Pista de sonido');
  expect(family()).toHaveTextContent('嫁');
  expect(family()).toHaveTextContent('稼');
});

it('keeps corrections and the two uses of 阝 separate', () => {
  expect(data.颗).toMatchObject({ semantic: '页', phonetic: '果', strokes: 'ppppppppssssss' });
  expect(data.惫).toMatchObject({ semantic: '心', phonetic: '备', strokes: 'ppppppppssss' });
  expect(data.院).toMatchObject({ semantic: '阝', hint: 'colina' });
  expect(data.都).toMatchObject({ semantic: '阝', hint: 'ciudad' });
  expect(data.理).toMatchObject({ semantic: '王', hint: 'jade' });
  expect(data.摔.reading).toBe('shuài');
});

it('separates meaning from graphic resemblance and leaves simple forms intact', () => {
  const [char, open] = createSignal('休');
  render(() => <CharacterParts character={char()} pinyin={indexRowFor(char())!.pinyin} traditional={false} onOpenCharacter={open} />);
  expect(within(formation()).getAllByText('Pista de significado')).toHaveLength(2);
  expect(formation()).not.toHaveTextContent('Pista de sonido');
  fireEvent.click(within(formation()).getByText('亻'));
  expect(char()).toBe('人');
  expect(screen.queryByRole('region', { name: 'Cómo se forma' })).toBeNull();
  open('学');
  expect(within(formation()).getAllByText('Pieza gráfica')).toHaveLength(2);
  expect(formation()).toHaveTextContent('niño');
});

it('counts repeated pieces and resets the strokes when opening another entry', async () => {
  const [char, open] = createSignal('森');
  render(() => <CharacterParts character={char()} pinyin={indexRowFor(char())!.pinyin} traditional={false} onOpenCharacter={open} />);
  expect(formation()).toHaveTextContent('árbol × 3');
  expect(within(formation()).getAllByRole('button')).toHaveLength(1);
  await waitFor(() => expect(formation().querySelectorAll('path[d][fill]')).toHaveLength(12));
  open('场');
  await waitFor(() => expect(formation().querySelectorAll('path[d][fill]')).toHaveLength(6));
  expect(within(formation()).getByRole('img', { name: '𠃓' }).querySelectorAll('path')).toHaveLength(3);
  expect(formation()).toHaveTextContent('yáng');
  expect(family()).toHaveTextContent('汤');
  fireEvent.click(within(family()).getByText('扬'));
  expect(char()).toBe('扬');
  expect(formation()).toHaveTextContent('mismo tono');
  expect(formation().querySelector('path[d][fill]')).toBeNull();
});

it('keeps phonetics out of visual-only groups and follows non-contiguous stroke order', () => {
  expect(data.辩).toMatchObject({ semantic: '讠', phonetic: '辡', strokes: 'pppppppssppppppp' });
  expect(shapes.森).toMatchObject({ chars: '木木木', strokes: '000011112222' });
  expect(shapes.器).toMatchObject({ chars: '口口犬口口', strokes: '0001112222333444' });
  expect(shapes.家).toMatchObject({ chars: '宀豕', roles: 'sv' });
  expect(Object.keys(shapes).some((char) => char in data)).toBe(false);
});

it('links abbreviated sounds, two sound clues and equivalent forms to their own families', () => {
  const [char, open] = createSignal('静');
  render(() => <CharacterParts character={char()} pinyin={indexRowFor(char())!.pinyin} traditional={false} onOpenCharacter={open} />);
  expect(within(formation()).getAllByText('Pista de sonido')).toHaveLength(2);
  expect(within(family()).getAllByRole('list')).toHaveLength(2);
  expect(family()).toHaveTextContent('清');
  expect(family()).toHaveTextContent('睁');
  open('撤');
  expect(formation()).toHaveTextContent('Abreviatura de 徹');
  expect(family()).toHaveTextContent('澈');
  expect(family()).toHaveTextContent('辙');
  fireEvent.click(within(formation()).getByText('Abreviatura de', { exact: false }));
  expect(char()).toBe('彻');
  expect(family()).toHaveTextContent('Con una abreviatura de 徹');
  expect(family()).toHaveTextContent('撤');
  open('梁');
  expect(within(formation()).getAllByText('Pista de significado')).toHaveLength(2);
  expect(within(formation()).getAllByText('Pista de sonido')).toHaveLength(1);
  open('到');
  expect(family()).toHaveTextContent('召');
  fireEvent.click(within(formation()).getByText('刂'));
  expect(char()).toBe('刀');
  expect(family()).toHaveTextContent('到');
  open('点');
  fireEvent.click(within(formation()).getByText('灬'));
  expect(char()).toBe('黑');
  open('热');
  fireEvent.click(within(formation()).getByText('灬'));
  expect(char()).toBe('火');
});

it('uses the reading of the sound component in context', () => {
  expect(data.仰.reading).toBe('yǎng');
  expect(data.昂.reading).toBe('áng');
  expect(data.犯.reading).toBe('fàn');
  expect(data.碍.reading).toBe('ài');
  expect(data.得.reading).toBe('dé');
  expect([data.谣, data.遥, data.摇].every((pair) => pair.reading === 'yáo')).toBe(true);
});

it('keeps origin notes separate from components and updates them on navigation', () => {
  const [char, open] = createSignal('人');
  render(() => <CharacterDetailSheet character={indexRowFor(char())!} onClose={() => {}} onOpenCharacter={open} />);
  const origin = () => screen.getByRole('region', { name: 'Origen del carácter' });
  expect(origin()).toHaveTextContent('de perfil');
  expect(within(origin()).getByText('人')).toHaveAttribute('lang', 'zh');
  fireEvent.click(within(family()).getByText('仁'));
  expect(formation()).toHaveTextContent('Pista de sonido');
  expect(screen.queryByRole('region', { name: 'Origen del carácter' })).toBeNull();
  open('门');
  const shape = () => screen.getByRole('region', { name: 'Forma del carácter' });
  expect(shape()).toHaveTextContent('門');
  fireEvent.click(screen.getByRole('button', { name: /Mostrar 門 en grande/ }));
  expect(shape()).toHaveTextContent('门');
  fireEvent.click(screen.getByRole('button', { name: /Mostrar 门 en grande/ }));
  open('一');
  expect(screen.queryByRole('region', { name: 'Forma del carácter' })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Origen del carácter' })).toBeNull();
});

it('matches the reviewed breakdown and family links on every HSK card', () => {
  const [char, open] = createSignal(catalog[0]);
  const { container } = render(() => (
    <CharacterParts character={char().character} pinyin={char().pinyin} traditional={false} onOpenCharacter={() => {}} />
  ));
  const variants = new Map(Object.entries({ 刂: '刀', 钅: '金', 礻: '示', 亻: '人', 饣: '食', 徹: '彻', 巛: '川', 𤴓: '正', '⺼': '肉' }));
  const sound = (piece: string) => variants.get(piece) ?? piece;
  const clues = new Map<string, string[]>();
  for (const [member, pair] of Object.entries(data)) clues.set(member, [sound(pair.phonetic)]);
  for (const [member, shape] of Object.entries(shapes)) {
    clues.set(member, [...shape.chars].filter((_, i) => 'pa'.includes(shape.roles[i])).map(sound));
  }
  expect(new Set(catalog.map((row) => row.character)).size).toBe(2650);
  for (const row of catalog) {
    open(row);
    const current = row.character;
    const analysis = container.querySelector('[aria-label="Cómo se forma"]');
    expect(Boolean(analysis), current).toBe(clues.has(current));
    const note = row.origin;
    const section = container.querySelector('[aria-label="Origen del carácter"], [aria-label="Forma del carácter"]');
    expect(section?.querySelector('p')?.textContent, current).toBe(note?.text);
    if (note) {
      if (analysis) expect(originFor(current), current).toBeDefined();
      expect(section?.getAttribute('aria-label'), current).toBe(note.type === 'origen' ? 'Origen del carácter' : 'Forma del carácter');
    }
    const bases = clues.get(current) ?? [];
    expect(analysis?.textContent?.match(/Pista de sonido/g)?.length ?? 0, current).toBe(bases.length);
    const links = container.querySelectorAll('[aria-label="Familia fonética"] button');
    const expected = new Set<string>();
    for (const [member, sounds] of clues) {
      if (member !== current && sounds.some((piece) => piece === current || bases.includes(piece))) expected.add(member);
    }
    const actual = [...links].map((button) => button.querySelector('[lang="zh-CN"]')?.textContent);
    expect(new Set(actual), current).toEqual(expected);
    expect(links.length, current).toBe(expected.size);
  }
}, 60000);
