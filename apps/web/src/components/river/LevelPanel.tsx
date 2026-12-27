import { For, onMount, Show } from 'solid-js';
import type { RiverStart } from '../../utils/riverStart';
import { remainingWords, roundLine } from '../../utils/studyRound';
import Icon from '../Icon';
import { TopicBar } from '../TopicProgress';
import type { RiverLevel } from './RiverMap';

/** How many characters of the round fit in one row of the panel. */
const ROW = 7;

export type LevelLoad = 'here' | 'loading' | 'failed';

/** What a level offers once the camera is over it: where the learner stands and the round that starts here. */
export default function LevelPanel(props: {
  level: RiverLevel;
  start: RiverStart;
  /** What the button does not say: other levels in the session, or words that schedule nothing. */
  note?: string;
  load: LevelLoad;
  onStart: () => void;
  onRetry: () => void;
  onWrite: () => void;
  onWords: () => void;
}) {
  let title!: HTMLHeadingElement;
  onMount(() => title.focus({ preventScroll: true }));
  const mist = () => props.level.mist;
  const words = () => 'round' in props.start ? props.start.round.words : [];
  const preview = () => {
    let room = ROW;
    return words().filter((word) => (room -= word.simplified.length) >= 0);
  };
  const started = () => mist().met > 0;
  const action = () => props.start.kind === 'halfway' ? 'Seguir donde lo dejaste' : started() ? 'Seguir' : 'Empezar';
  const detail = () => {
    const start = props.start;
    if (start.kind === 'halfway') {
      const fresh = start.round.fresh;
      const count = remainingWords(start.left);
      return count[0].toUpperCase() + count.slice(1) + (fresh ? ` · ${fresh} ${fresh === 1 ? 'nueva' : 'nuevas'}` : '');
    }
    return 'round' in start ? roundLine(start.round, start.kind === 'today' ? start.due : undefined) : '';
  };
  return (
    <section class="animate-rise text-center [animation-delay:180ms]" aria-labelledby="level-title">
      <h2 id="level-title" ref={title} tabindex="-1" class="flex outline-none items-center justify-center gap-2.5 font-display text-[1.75rem] leading-none">
        <span class="font-hanzi text-[2.25rem]" lang="zh-CN" aria-hidden="true">{props.level.water.glyph}</span> HSK {props.level.water.level}
      </h2>
      <Show when={props.load === 'here'} fallback={
        <div class="py-5" role="status">
          <Show when={props.load === 'failed'} fallback={<p class="text-ink-soft">Bajando {mist().total} palabras…</p>}>
            <p>No se han podido bajar las palabras de HSK {props.level.water.level}. Hace falta conexión.</p>
            <button type="button" class="btn-quiet mt-3 h-12 px-6" onClick={() => props.onRetry()}>Reintentar</button>
          </Show>
        </div>
      }>
        <p class="mt-1.5 text-sm tabular-nums text-ink-soft">
          {started() ? `${mist().met} de ${mist().total} vistas · ${mist().recalled} ${mist().recalled === 1 ? 'recordada' : 'recordadas'}` : `${mist().total} palabras`}
        </p>
        <TopicBar counts={mist()} class="mx-auto mt-2 max-w-[16rem]" />
        <ul class="mt-3 flex items-baseline justify-center gap-x-5 whitespace-nowrap font-hanzi text-[1.75rem] leading-tight [@media(max-height:600px)]:hidden" lang="zh-CN" aria-label="En esta ronda">
          <For each={preview()}>{(word) => <li classList={{ 'text-ink-faint': !word.isNew }}>{word.simplified}</li>}</For>
        </ul>
        <button type="button" class="btn-ink mt-3 h-16 w-full flex-col gap-0.5" disabled={!words().length} aria-label={`${action()}, ${detail()}`} onClick={() => props.onStart()}>
          <span class="leading-tight">{action()}</span>
          <span class="font-sans text-sm leading-tight opacity-85">{detail()}</span>
        </button>
        <Show when={props.note}><p class="mt-2 text-sm leading-snug text-ink-soft text-balance">{props.note}</p></Show>
        <div class="mt-1 flex justify-center gap-2">
          <button type="button" class="btn-ghost h-11 px-4 text-[0.9375rem]" onClick={() => props.onWrite()}><Icon name="inkBrush" size={18} />Escribir</button>
          <button type="button" class="btn-ghost h-11 px-4 text-[0.9375rem]" onClick={() => props.onWords()}><Icon name="cards" size={18} />Ver la lista</button>
        </div>
      </Show>
    </section>
  );
}
