import { createEffect, createMemo, createSignal, ErrorBoundary, For, lazy, on, Show } from 'solid-js';
import type { CharacterOrigin as Note } from '@jiayou/content';
import { originNote } from '../../data/characterDetails';
import { legacyCharacterDetails } from '../../utils/characterSearch';
import Icon from '../Icon';
import { originFor } from './forms';

const OriginEvolution = lazy(() => import('./OriginEvolution'));

function Explanation(props: { text: string }) {
  return (
    <p class="mt-1 text-sm leading-relaxed">
      <For each={props.text.split(/(\p{Script=Han}+)/u)}>{part => (
        /\p{Script=Han}/u.test(part) ? <span lang="zh" class="font-hanzi text-lg leading-none">{part}</span> : part
      )}</For>
    </p>
  );
}

function Comparison(props: { char: string; note: Note }) {
  const origin = createMemo(() => originFor(props.char, props.note));
  return (
    <Show when={origin()} keyed>{entry => (
      <ErrorBoundary fallback={<p class="py-2 text-sm text-ink-soft">No se han podido cargar las grafías. Vuelve a abrir la ficha con conexión.</p>}>
        <OriginEvolution origin={entry} />
      </ErrorBoundary>
    )}</Show>
  );
}

export function CharacterOrigin(props: { char: string; note?: Note }) {
  const note = () => originNote(props.char, props.note);
  const title = () => note()?.type === 'origen' ? 'Origen del carácter' : 'Forma del carácter';
  return (
    <Show when={note() && props.char} keyed>{char => {
      const [expanded, setExpanded] = createSignal(false);
      return (
        <section class="tile mt-5 px-3 py-3" aria-label={title()}>
          <h3 class="eyebrow">{title()}</h3>
          <Explanation text={note()!.text} />
          <Show when={note()!.evolution}>
            <button type="button" aria-expanded={expanded()} onClick={() => setExpanded(value => !value)}
              class="mt-2 flex min-h-11 w-full items-center gap-2 border-t border-line/70 pt-1 text-sm font-semibold text-jade">
              {expanded() ? 'Ocultar evolución' : 'Ver cómo evolucionó'}
              <Icon name="next" size={16} class={expanded() ? 'ml-auto -rotate-90' : 'ml-auto rotate-90'} />
            </button>
            <Show when={expanded()}>
              <Comparison char={char} note={note()!} />
            </Show>
          </Show>
        </section>
      );
    }}</Show>
  );
}

export function WordOrigins(props: { characters: readonly string[] }) {
  const [selected, select] = createSignal('');
  const legacy = legacyCharacterDetails(() => props.characters.join(''));
  createEffect(on(() => props.characters.join(''), () => select(''), { defer: true }));
  const entries = createMemo(() => [...new Set(props.characters)].flatMap(char => {
    const note = originNote(char, legacy()?.get(char)?.origin);
    return note?.evolution ? [{ char, note }] : [];
  }));
  return (
    <Show when={entries().length}>
      <section class="tile mt-4 divide-y divide-line/70 px-3 text-left" aria-label="Evolución de la escritura">
        <For each={entries()}>{entry => {
          const open = () => selected() === entry.char;
          return (
            <div>
              <button type="button" class="flex min-h-12 w-full items-center gap-2 text-sm font-semibold text-jade"
                aria-expanded={open()} onClick={() => select(open() ? '' : entry.char)}>
                <span class="font-hanzi text-2xl font-normal text-seal" lang="zh-CN">{entry.char}</span>
                {open() ? 'Ocultar evolución' : 'Ver cómo evolucionó'}
                <Icon name="next" size={16} class={open() ? 'ml-auto -rotate-90' : 'ml-auto rotate-90'} />
              </button>
              <Show when={open()}>
                <Explanation text={entry.note.text} />
                <Comparison char={entry.char} note={entry.note} />
              </Show>
            </div>
          );
        }}</For>
      </section>
    </Show>
  );
}
