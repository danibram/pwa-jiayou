import { referenceData } from '../utils/resourceFiles';
import { type Component, createMemo, createResource, For, Show } from 'solid-js';
import { foldPinyin, glossHead, toneOf } from '@jiayou/chinese';
import data from '../data/characterParts.json';
import type { HSKCharacter } from '../types';
import shapeData from '../data/characterShapes.json';
import type { CharacterJson } from 'hanzi-writer';
import { indexRowFor } from '../utils/characterSearch';
import { familyBase, isSound, phoneticFamilies } from '../utils/phoneticFamilies';
import { hasStrokeData } from '../utils/levelPacks';
import { loadStrokeData } from '../utils/strokeData';
import Icon from './Icon';
import Pinyin from './Pinyin';
import RiceGrid from './RiceGrid';
import { CharacterOrigin } from './origin/CharacterOrigin';

interface Props {
  character: string;
  pinyin: string;
  traditional: boolean;
  origin?: HSKCharacter['origin'];
  onOpenCharacter?: (character: string) => void;
}

type Parts = typeof data[keyof typeof data];
const parts = new Map<string, Parts>(Object.entries(data));
const shapes = new Map<string, { chars: string; hints: string[]; roles: string; strokes: string }>(Object.entries(shapeData));
let { members, bases, abbreviations } = phoneticFamilies(data, shapeData);
let installed = data;
function usePublishedParts() {
  const pairs = referenceData('characterParts', data);
  if (installed === pairs) return;
  const drawings = referenceData('characterShapes', shapeData);
  installed = pairs;
  parts.clear();
  shapes.clear();
  for (const [char, row] of Object.entries(pairs)) parts.set(char, row);
  for (const [char, row] of Object.entries(drawings)) shapes.set(char, row);
  ({ members, bases, abbreviations } = phoneticFamilies(pairs, drawings));
}

const fullForms: Record<string, string> = {
  亻: '人', 讠: '言', 纟: '丝', 扌: '手', 忄: '心', '⺗': '心', 氵: '水',
  礻: '示', 衤: '衣', 饣: '食', 犭: '犬', 钅: '金', 刂: '刀', '⺼': '肉', '⺮': '竹',
  艹: '草', 罒: '网', 耂: '老', 辶: '辵', 攵: '攴',
};

function fullForm(char: string, hint?: string) {
  if (char === '灬') return hint === 'negro' ? '黑' : hint === 'fuego' ? '火' : char;
  if (char === '巳' && hint === 'ciudad') return '邑';
  if (char === '阝') return hint === 'ciudad' ? '邑' : hint === 'colina' ? '阜' : char;
  if (char === '王' && hint === 'jade') return '玉';
  if (char === '冫' && hint === 'agua') return '水';
  return fullForms[char] ?? char;
}

interface PieceInfo {
  char: string;
  hint: string;
  role: string;
  color: string;
  count: number;
}

function analysisFor(character: string) {
  usePublishedParts();
  const pair = parts.get(character);
  if (pair) {
    return {
      pieces: [
        { char: pair.semantic, hint: pair.hint, role: 's', color: 'jade', count: 1 },
        { char: pair.phonetic, hint: pair.reading, role: 'p', color: 'seal', count: 1 },
      ],
      mask: Array.from(pair.strokes, (role) => role === 's' ? 0 : 1),
    };
  }
  const shape = shapes.get(character);
  if (!shape) return;
  const pieces: PieceInfo[] = [];
  const indices = Array.from(shape.chars, (char, i) => {
    const role = shape.roles[i];
    const existing = pieces.findIndex((part) => part.char === char && part.role === role);
    if (existing >= 0) {
      pieces[existing].count++;
      return existing;
    }
    const palette = isSound(role) ? ['seal', 'tone-2']
      : role === 's' ? ['jade', 'gold-deep', 'tone-1', 'tone-2', 'ink'] : ['tone-1', 'gold-deep', 'tone-2', 'ink', 'tone-4'];
    const color = palette.find((token) => !pieces.some((piece) => piece.color === token))!;
    return pieces.push({ char, hint: shape.hints[i], role, color, count: 1 }) - 1;
  });
  return { pieces, mask: Array.from(shape.strokes, (digit) => indices[Number(digit)]) };
}

type Analysis = NonNullable<ReturnType<typeof analysisFor>>;

const PieceGlyph: Component<{ char: string; glyph?: CharacterJson; mask: number[]; index: number; abbreviated?: boolean }> = (props) => {
  const drawing = createMemo(() => {
    const glyph = props.glyph;
    if (!glyph || (!props.abbreviated && !/[㐀-䶿\u{20000}-\u{323af}]/u.test(props.char))) return;
    const belongs = (_: unknown, i: number) => props.mask[i] === props.index;
    const points = glyph.medians.filter(belongs).flat();
    if (!points.length) return;
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const viewBox = [Math.min(...xs) - 90, -Math.max(...ys) - 90,
      Math.max(...xs) - Math.min(...xs) + 180, Math.max(...ys) - Math.min(...ys) + 180].join(' ');
    return { viewBox, paths: glyph.strokes.filter(belongs) };
  });
  return (
    <Show when={drawing()} fallback={props.char}>{(drawing) => (
      <svg viewBox={drawing().viewBox} width="1em" height="1em" role="img" aria-label={props.char}>
        <g transform="scale(1, -1)" fill="currentColor">
          <For each={drawing().paths}>{(d) => <path d={d} />}</For>
        </g>
      </svg>
    )}</Show>
  );
};

const Piece: Component<{
  piece: PieceInfo;
  index: number;
  mask: number[];
  glyph?: CharacterJson;
  onOpen?: Props['onOpenCharacter'];
}> = (props) => {
  const piece = () => props.piece;
  const target = () => isSound(piece().role) ? familyBase(piece().char) : fullForm(piece().char, piece().hint);
  const linked = () => props.onOpen && indexRowFor(target());
  const color = () => `rgb(var(--${piece().color}))`;
  return (
    <button
      type="button"
      disabled={!linked()}
      class="flex min-h-12 w-full items-center gap-2 py-1 text-left enabled:active:bg-ink/5 disabled:opacity-100"
      onClick={() => props.onOpen?.(target())}
    >
      <span
        lang="zh-CN"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-tile font-hanzi text-[1.75rem] leading-none"
        style={{ color: color(), 'background-color': `rgb(var(--${piece().color}) / 0.1)` }}
      >
        <PieceGlyph char={piece().char} abbreviated={piece().role === 'a'} mask={props.mask} index={props.index} glyph={props.glyph} />
      </span>
      <span class="min-w-0 flex-1 text-sm leading-tight">
        <span class="block text-xs" style={{ color: color() }}>
          {isSound(piece().role) ? 'Pista de sonido' : piece().role === 's' ? 'Pista de significado' : 'Pieza gráfica'}
        </span>
        <Show when={piece().role === 'a'}>
          <span class="block">Abreviatura de <span lang="zh-CN">{piece().char}</span></span>
        </Show>
        <Show when={isSound(piece().role)} fallback={piece().hint}><Pinyin text={piece().hint} plain /></Show>
        <Show when={piece().count > 1}> × {piece().count}</Show>
        <Show when={target() !== piece().char && linked()}>
          <span lang="zh-CN" class="ml-1.5 font-hanzi text-ink-soft">{target()}</span>
        </Show>
      </span>
      <Show when={linked()}><Icon name="next" size={14} class="shrink-0 text-ink-faint" /></Show>
    </button>
  );
};

const Diagram: Component<{ char: string; analysis: Analysis; glyph?: CharacterJson }> = (props) => {
  return (
    <div aria-hidden="true" class="relative aspect-square w-[31%] max-w-28 shrink-0">
      <RiceGrid class="absolute inset-0 h-full w-full" />
      <svg viewBox="0 0 1024 1024" class="absolute inset-[5%] h-[90%] w-[90%]">
        <Show when={props.glyph?.strokes} fallback={
          <text x="512" y="540" text-anchor="middle" dominant-baseline="central" font-size="880" fill="currentColor" class="font-hanzi" lang="zh-CN">{props.char}</text>
        }>{(strokes) => (
          <g transform="translate(0, 900) scale(1, -1)">
            <For each={strokes()}>{(path, i) => (
              <path d={path} fill={`rgb(var(--${props.analysis.pieces[props.analysis.mask[i()]].color}))`} />
            )}</For>
          </g>
        )}</Show>
      </svg>
    </div>
  );
};

function comparison(base: string, reading: string) {
  if (foldPinyin(base) !== foldPinyin(reading)) return 'Hoy se pronuncian distinto.';
  return toneOf(base) === toneOf(reading) ? 'Se pronuncian igual, con el mismo tono.' : 'Comparten la sílaba, pero cambia el tono.';
}

const SoundComparison: Component<{ pieces: PieceInfo[]; pinyin: string }> = (props) => {
  const sounds = props.pieces.filter((piece) => isSound(piece.role));
  return (
    <Show when={sounds.length}>
      <p class="mt-2 text-xs leading-relaxed text-ink-soft">
        <For each={sounds}>{(sound, index) => (
          <>
            {index() > 0 && ' y '}
            <Pinyin text={sound.hint} plain />
          </>
        )}</For>
        {' → '}<Pinyin text={props.pinyin} plain />.{' '}
        {sounds.length === 1 ? comparison(sounds[0].hint, props.pinyin) : 'Ambas piezas dan pistas sobre el sonido antiguo.'}
      </p>
    </Show>
  );
};

function relatives(base: string, current: string, pinyin: string) {
  const rows = [...members.get(base) ?? []].flatMap((char) => {
    const row = char !== current && indexRowFor(char);
    return row ? [row] : [];
  });
  const currentSound = foldPinyin(pinyin);
  return rows.sort((a, b) => {
    const first = foldPinyin(a.pinyin);
    const second = foldPinyin(b.pinyin);
    return Number(second === currentSound) - Number(first === currentSound)
      || first.localeCompare(second) || toneOf(a.pinyin) - toneOf(b.pinyin);
  });
}

const CharacterParts: Component<Props> = (props) => {
  const analysis = createMemo(() => analysisFor(props.character));
  const [data] = createResource(() => analysis() && hasStrokeData(props.character) && props.character,
    (char) => loadStrokeData(char).catch(() => undefined));
  const glyph = () => !data.loading && data()?.strokes.length === analysis()?.mask.length ? data() : undefined;
  const groups = createMemo(() => {
    const keys = new Set([...bases.get(props.character) ?? [], props.character]);
    return [...keys].flatMap((base) => {
      const index = analysis()?.pieces.findIndex((piece) => isSound(piece.role) && familyBase(piece.char) === base) ?? -1;
      const piece = analysis()?.pieces[index];
      const rows = relatives(base, props.character, props.pinyin);
      return rows.length ? [{ base, rows, index, piece }] : [];
    });
  });
  return (
    <>
      <CharacterOrigin char={props.character} note={props.origin} />
      <Show when={analysis()} keyed>{(item) => (
        <section class="mt-5" aria-label="Cómo se forma">
          <h3 class="eyebrow">Cómo se forma</h3>
          <div class="tile mt-2 px-3 py-3">
            <Show when={props.traditional}>
              <p class="mb-2 text-sm text-ink-soft">En simplificado · <span lang="zh-CN">{props.character}</span></p>
            </Show>
            <div class="flex items-center gap-4">
              <Diagram char={props.character} analysis={item} glyph={glyph()} />
              <div class="min-w-0 flex-1 divide-y divide-line/70">
                <For each={item.pieces}>{(piece, i) => (
                  <Piece piece={piece} index={i()} mask={item.mask} glyph={glyph()} onOpen={props.onOpenCharacter} />
                )}</For>
              </div>
            </div>
            <SoundComparison pieces={item.pieces} pinyin={props.pinyin} />
          </div>
        </section>
      )}</Show>
      <Show when={groups().length}>
        <section class="mt-5" aria-label="Familia fonética">
          <h3 class="eyebrow">Familia fonética</h3>
          <For each={groups()}>{({ base, rows, index, piece }) => (
            <div class="mt-1.5">
              <p class="text-sm text-ink-soft">
                {abbreviations.has(base) ? 'Con una abreviatura de ' : 'Con '}
                <span lang="zh-CN" class="inline-flex align-middle font-hanzi text-lg" style={{ color: `rgb(var(--${piece?.color ?? 'seal'}))` }}>
                  <PieceGlyph char={abbreviations.get(base) ?? base} mask={analysis()?.mask ?? []}
                    index={index} glyph={piece?.role === 'p' && piece.char === base ? glyph() : undefined} />
                </span>{abbreviations.has(base) ? '' : ' como componente fonético'}
              </p>
              <ul class="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <For each={rows}>{(row) => (
                  <li>
                    <button
                      type="button"
                      class="tile flex h-full w-full items-center gap-2 px-2.5 py-2 text-left active:bg-ink/5 disabled:opacity-100"
                      disabled={!props.onOpenCharacter}
                      aria-label={`Abrir ${row.character}, ${row.pinyin}, ${glossHead(row.gloss)}`}
                      onClick={() => props.onOpenCharacter?.(row.character)}
                    >
                      <span lang="zh-CN" class="font-hanzi text-[1.65rem] leading-none">{row.character}</span>
                      <span class="min-w-0 leading-tight">
                        <Pinyin text={row.pinyin} class="block text-sm" />
                        <span class="line-clamp-2 text-xs text-ink-soft">{glossHead(row.gloss)}</span>
                      </span>
                    </button>
                  </li>
                )}</For>
              </ul>
            </div>
          )}</For>
        </section>
      </Show>
    </>
  );
};

export default CharacterParts;
