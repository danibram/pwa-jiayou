import { Component, createSignal, For, Index, onMount, Show } from 'solid-js';
import { nextReviewsLabel, type ProgressSummary } from '../utils/progressSummary';
import type { HomeSnapshot } from '../utils/homeSnapshot';
import Icon from './Icon';

interface HomeProgressProps {
  summary: ProgressSummary;
  /** Feminine for "palabras", masculine for "caracteres". */
  feminine: boolean;
  /** Starts a session with the weak items. */
  onWeak: () => void;
  /** The counts Home showed on the previous visit. The bar grows from them and the gains are named once. */
  previous?: HomeSnapshot | null;
  /** Starts the session that writes characters already known from words. */
  onKnown?: () => void;
  /** Unseen characters known from words, outside the daily cap. Defaults to the summary's count. */
  knownCount?: number;
  /** Today so far: how many items were studied and how many of them were new. It only grows during the day. */
  today?: { studied: number; fresh: number; noun: [string, string] };
}

const pct = (part: number, total: number) => (total ? (part / total) * 100 : 0);

/** One segment per memory step, from dominadas down to nuevas, so a week of practice already shows. */
const HomeProgress: Component<HomeProgressProps> = (props) => {
  const s = () => props.summary;
  const newLabel = () => (props.feminine ? 'nuevas' : 'nuevos');
  const steps = () => {
    const [mastered, recalled] = props.feminine ? ['dominadas', 'recordadas'] : ['dominados', 'recordados'];
    const starting = (counts: HomeSnapshot) => counts.learning - counts.firm - counts.recalled;
    const before = props.previous ?? undefined;
    return [
      { label: mastered, tint: 'bg-jade', count: s().mastered, before: before?.mastered },
      { label: 'firmes', tint: 'bg-jade/60', count: s().firm, before: before?.firm },
      { label: recalled, tint: 'bg-gold', count: s().recalled, before: before?.recalled },
      { label: 'aprendiendo', tint: 'bg-gold/45', count: starting(s()), before: before && starting(before) },
    ];
  };
  /** Empty steps stay out of the legend, except the one every learner starts on. */
  const shown = () => steps().filter((step) => step.count > 0 || step.label === 'aprendiendo');
  // Starts at the old widths, then moves to the new ones, so the gain is something you see.
  const [grown, setGrown] = createSignal(!props.previous);
  onMount(() => {
    if (!grown()) requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
  });
  const width = (now: number, before: number | undefined) => `${pct(grown() || before === undefined ? now : before, s().total)}%`;
  /** One line for the whole day, not a diff against the last visit, so it does not jump between visits. */
  const todayLine = () => {
    const t = props.today;
    if (!t || t.studied === 0) return '';
    const studied = `${t.studied} ${t.studied === 1 ? t.noun[0] : t.noun[1]}`;
    const fresh = t.fresh > 0 ? `, ${t.fresh} ${t.fresh === 1 ? newLabel().slice(0, -1) : newLabel()}` : '';
    return `Hoy has estudiado ${studied}${fresh}`;
  };
  const next = () => nextReviewsLabel(s());
  const known = () => props.knownCount ?? s().metElsewhere;
  return (
    <div class="mt-3">
      <div
        class="flex h-1.5 overflow-hidden rounded-full bg-line/70"
        role="img"
        aria-label={`${shown().map((step) => `${step.count} ${step.label}`).join(', ')}, ${s().fresh} ${newLabel()}`}
      >
        <Index each={steps()}>
          {(step) => <div class={`h-full transition-[width] duration-700 ease-out ${step().tint}`} style={{ width: width(step().count, step().before) }} />}
        </Index>
      </div>
      <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-ink-soft">
        <For each={shown()}>{(step) => (
          <span class="inline-flex items-center gap-1.5">
            <span class={`h-2 w-2 rounded-full ${step.tint}`} aria-hidden="true" />
            {step.count} {step.label}
          </span>
        )}</For>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2 w-2 rounded-full bg-line" aria-hidden="true" />
          {s().fresh} {newLabel()}
        </span>
      </div>
      <Show when={todayLine()}>
        <p class="mt-1.5 text-xs font-medium tabular-nums text-jade">{todayLine()}</p>
      </Show>
      <Show when={known() > 0}>
        <Show
          when={props.onKnown}
          fallback={
            <p class="mt-1.5 text-xs text-ink-soft">
              {known()} ya {known() === 1 ? 'lo conoces' : 'los conoces'} de palabras.
            </p>
          }
        >
          <button
            type="button"
            class="mt-1.5 inline-flex min-h-11 items-center gap-1 text-left text-sm text-ink underline decoration-ink/30 underline-offset-4"
            onClick={() => props.onKnown?.()}
          >
            {known()} ya {known() === 1 ? 'lo conoces' : 'los conoces'} de palabras: {known() === 1 ? 'escríbelo' : 'escríbelos'}
            <Icon name="next" size={14} class="text-ink-faint" />
          </button>
        </Show>
      </Show>
      {/* Secondary facts: one quiet line, so the bottom button stays the only call to action. */}
      <Show when={next() || s().weak > 0}>
        <div class="mt-1 flex min-h-8 flex-wrap items-center gap-x-1.5 text-xs tabular-nums text-ink-soft">
          <Show when={next()}>
            <span>{next()}</span>
          </Show>
          <Show when={next() && s().weak > 0}><span aria-hidden="true">·</span></Show>
          <Show when={s().weak > 0}>
            <button
              type="button"
              class="inline-flex min-h-11 items-center text-ink underline decoration-seal/50 underline-offset-4"
              onClick={() => props.onWeak()}
            >
              {`Repasar ${s().weak} ${s().weak === 1 ? 'flojo' : 'flojos'}`}
            </button>
          </Show>
        </div>
      </Show>
    </div>
  );
};

export default HomeProgress;
