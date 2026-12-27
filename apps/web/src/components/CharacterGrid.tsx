import { createEffect, createMemo, createSignal, For, on, onCleanup, Show, type JSX } from 'solid-js';
import { glossHead, mainMeaning } from '@jiayou/chinese';
import { characterStore } from '../stores/characterStore';
import { type characterSkills, writingState, type WritingState } from '../utils/characterProgress';
import { characterOrWordStub } from '../utils/wordCharacter';
import { useLearningStore } from './LearningStoreContext';
import Pinyin from './Pinyin';
import SpeakButton from './SpeakButton';
import Icon from './Icon';

export interface CharacterGroup {
  title?: string;
  characters: readonly string[];
}

interface Props {
  groups: readonly CharacterGroup[];
  skills?: ReturnType<typeof characterSkills>;
  /** Writes one character on its own. */
  onWrite: (char: string) => void;
  /** Opens the character's own sheet. */
  onOpen?: (char: string) => void;
  empty?: JSX.Element;
  /** A line after the tiles. */
  note?: string;
}

const STATES: { state: WritingState; label: string; detail: string; tile: string }[] = [
  { state: 'firm', label: 'Firmes', detail: 'Aguanta una semana o más sin repasar', tile: 'border-jade bg-jade-soft' },
  { state: 'learning', label: 'Aprendiendo', detail: 'Lo estás aprendiendo', tile: 'border-gold bg-raised' },
  { state: 'weak', label: 'Te cuestan', detail: 'Lo has fallado hace poco', tile: 'border-seal bg-seal-soft' },
  { state: 'new', label: 'Sin escribir', detail: 'Aún no lo has escrito', tile: 'border-dashed border-line text-ink-soft' },
];
const lookOf = (state: WritingState) => STATES.find(look => look.state === state)!;

/** Characters as tiles coloured by how the learner writes them. Tapping one says what it means and offers to write it. */
export default function CharacterGrid(props: Props) {
  const store = useLearningStore();
  const [picked, setPicked] = createSignal<string>();
  const all = createMemo(() => props.groups.flatMap(group => group.characters));
  createEffect(on(all, chars => { if (!chars.includes(picked() ?? '')) setPicked(undefined); }, { defer: true }));
  const [limit, setLimit] = createSignal(1);
  let scroll!: HTMLDivElement;
  createEffect(on(() => props.groups, () => {
    setLimit(1);
    scroll.scrollTop = 0;
  }, { defer: true }));
  const shown = createMemo(() => props.skills && all().length > 350 ? props.groups.slice(0, limit()) : props.groups);
  const next = () => props.groups[shown().length];
  const loadMore = () => setLimit(n => n + 1);
  const revealOnScroll = (button: HTMLButtonElement) => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadMore();
    }, { rootMargin: '500px' });
    observer.observe(button);
    onCleanup(() => observer.disconnect());
  };
  const states = createMemo(() => new Map(all().map(char => [char, props.skills?.get(char)?.state ?? writingState(char, store)])));
  const writingDetail = (char: string) => {
    const skill = props.skills?.get(char);
    if (skill?.mastered) return 'Dominas su escritura';
    if (skill?.memory && !skill.weak) return 'Lo has escrito de memoria';
    return lookOf(states().get(char) ?? 'new').detail;
  };
  const count = (state: WritingState) => [...states().values()].filter(value => value === state).length;
  const started = (group: CharacterGroup) => group.characters.filter(char => states().get(char) !== 'new').length;
  const known = (char: string) => characterOrWordStub(char, characterStore.state.characters);
  const meaning = (char: string) => { const row = known(char); return row ? glossHead(mainMeaning(row)) : ''; };

  return (
    <div class="flex min-h-0 flex-1 flex-col [@media(max-height:480px)]:-mx-4 [@media(max-height:480px)]:block [@media(max-height:480px)]:overflow-y-auto [@media(max-height:480px)]:px-4">
      <Show when={!props.skills}>
        <ul class="flex shrink-0 flex-wrap gap-x-4 gap-y-1 py-2 text-xs text-ink-soft [@media(max-height:480px)]:sr-only" aria-label="Cómo los escribes">
          <For each={STATES.filter(look => count(look.state) > 0)}>{look => (
            <li class="flex items-center gap-1.5">
              <span class={`h-3 w-3 rounded border-[1.5px] ${look.tile}`} aria-hidden="true" />
              {look.label} <span class="font-semibold tabular-nums text-ink">{count(look.state)}</span>
            </li>
          )}</For>
        </ul>
      </Show>
      <div ref={scroll} class="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-3 no-scrollbar [@media(max-height:480px)]:overflow-visible">
        <Show when={all().length} fallback={props.empty}>
          <For each={shown()}>{group => (
            <section class="[content-visibility:auto]" aria-label={group.title}>
              <Show when={group.title && (!props.skills || props.groups.length > 1)}>
                <h2 class="mb-2 mt-3 flex items-baseline justify-between text-sm font-semibold">
                  {group.title}
                  <span class="text-xs font-normal tabular-nums text-ink-soft">{props.skills ? group.characters.length : `${started(group)} de ${group.characters.length} empezados`}</span>
                </h2>
              </Show>
              <ul class="grid grid-cols-[repeat(auto-fill,minmax(3.1rem,1fr))] gap-1.5 p-1">
                <For each={group.characters}>{char => {
                  const look = () => lookOf(states().get(char) ?? 'new');
                  return (
                    <li>
                      <button
                        type="button"
                        class={`relative flex aspect-square w-full items-center justify-center rounded-[0.9rem] border-[1.5px] font-hanzi text-[1.75rem] leading-none transition-transform active:scale-95 ${look().tile}`}
                        classList={{ 'outline outline-2 outline-offset-1 outline-ink': picked() === char }}
                        aria-pressed={picked() === char}
                        aria-label={[char, meaning(char), props.skills?.get(char)?.hearing, writingDetail(char).toLowerCase()].filter(Boolean).join(', ')}
                        onClick={() => setPicked(current => (current === char ? undefined : char))}
                      >
                        <span lang="zh-CN">{char}</span>
                        <Show when={props.skills?.get(char)?.heard}>
                          <Icon name="sound" size={12} class="absolute left-1 top-1 text-jade" />
                        </Show>
                        <Show when={props.skills?.get(char)?.memory}>
                          <Icon name="inkBrush" size={12} class="absolute bottom-1 right-1 text-jade" />
                        </Show>
                      </button>
                    </li>
                  );
                }}</For>
              </ul>
            </section>
          )}</For>
          <Show when={next()} keyed>{group => (
            <button type="button" ref={revealOnScroll} class="btn-quiet min-h-11 w-full" onClick={loadMore}>Ver {group.title}</button>
          )}</Show>
          <Show when={props.note}><p class="mt-3 text-sm text-ink-soft">{props.note}</p></Show>
        </Show>
      </div>
      <Show when={picked()}>
        {char => (
          <div class="sheet mt-2 flex shrink-0 [@media(max-height:480px)]:sticky [@media(max-height:480px)]:bottom-0 items-center gap-3 p-3 animate-rise" role="group" aria-label={`Carácter ${char()}`}>
            <div class="flex shrink-0 flex-col items-center gap-1">
              <span lang="zh-CN" class="font-hanzi text-[2.75rem] leading-none">{char()}</span>
              <Show when={known(char())}>{row => <SpeakButton size="sm" label={`Escuchar ${char()}`} pinyin={row().pinyin} hanzi={char()} />}</Show>
            </div>
            <div class="min-w-0 flex-1">
              <Show when={known(char())}>{row => <Pinyin text={row().pinyin} class="block text-base font-medium leading-tight" />}</Show>
              <p class="truncate text-sm leading-tight first-letter:uppercase">{meaning(char())}</p>
              <Show when={props.skills?.get(char())}>{skill => <p class="mt-1 text-xs leading-tight text-ink-soft">{skill().hearing}</p>}</Show>
              <p class="mt-0.5 text-xs leading-tight text-ink-soft">{writingDetail(char())}</p>
            </div>
            <div class="flex shrink-0 flex-col gap-1.5">
              <button type="button" class="btn-quiet h-11 px-3 text-sm" onClick={() => props.onWrite(char())}>Escribir este</button>
              <Show when={props.onOpen && known(char())}>
                <button type="button" class="btn-ghost h-11 px-3 text-sm" onClick={() => props.onOpen!(char())}>Ver ficha</button>
              </Show>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
}
