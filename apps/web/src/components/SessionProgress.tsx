import { Component, createEffect, createSignal, on, onCleanup, Show } from 'solid-js';
import Icon from './Icon';
import type { LearningSessionView } from './learning';

interface SessionProgressProps {
  streak?: number;
  words?: LearningSessionView['words'];
  /** Cards answered so far, repeats included. */
  done: number;
  /** Cards still to answer, the one on screen included. A miss adds one. */
  left: number;
  /** Shown before the count, for example "Práctica libre". */
  note?: string;
}

/** Shared progress line for word and character sessions: one bar over every card, and what is left. */
const SessionProgress: Component<SessionProgressProps> = (props) => {
  /** A miss puts a card back. The count flashes so the jump up is not a mystery. */
  const [grew, setGrew] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(() => props.left, (left, previous) => {
    if (previous === undefined || left <= previous) return;
    setGrew(true);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => setGrew(false), 700);
  }));
  onCleanup(() => { if (timer) clearTimeout(timer); });
  return (
    <div class="flex-shrink-0">
      <div class="flex h-6 items-center justify-center gap-1.5 whitespace-nowrap text-sm text-ink-soft tabular-nums">
        <Show when={props.note}>
          <span class="truncate">{props.note}</span>
          <span aria-hidden="true">·</span>
        </Show>
        <span class="inline-block transition-colors duration-300" classList={{ 'animate-pop font-semibold text-gold-deep': grew() }}>
          <Show when={props.words} fallback={props.left === 0 ? 'Completada' : props.left === 1 ? 'Queda 1 tarjeta' : `Quedan ${props.left} tarjetas`}>
            {(words) => <>{words().done} de {words().total}<span class={props.note || props.streak ? 'sr-only' : ''}>{words().total === 1 ? ' palabra' : ' palabras'}</span></>}
          </Show>
        </span>
        <span aria-live="polite" class="empty:hidden">
          <Show when={props.streak} keyed>{(n) => (
            <span class="study-reward inline-flex items-center gap-1 rounded-full bg-jade-soft px-2 py-0.5 text-xs font-semibold text-jade"
              classList={{ 'study-sparks': n === 3 || n % 5 === 0 }}>
              <Icon name="check" size={15} />{n}
              <span class={props.note ? 'sr-only' : '[@media(max-width:359px)]:sr-only'}>{n === 1 ? ' acierto' : ' seguidos'}</span>
              <span class="sr-only"> sin pistas</span>
            </span>
          )}</Show>
        </span>
      </div>
      <div class="mx-auto mt-1.5 h-1 w-full max-w-[12rem] overflow-hidden rounded-full bg-line"
        role="progressbar" aria-label={props.words ? 'Progreso de palabras' : 'Tarjetas completadas'} aria-valuenow={props.words?.progress ?? props.done} aria-valuemax={props.done + props.left}>
        <div
          class="h-full rounded-full bg-jade transition-[width] duration-300 ease-out"
          style={{ width: `${props.done + props.left ? ((props.words?.progress ?? props.done) / (props.done + props.left)) * 100 : 0}%` }}
        />
      </div>
    </div>
  );
};

/** Every card counts, so a miss that comes back grows what is left instead of hiding in a "+N". */
export const sessionCounts = <T,>(deck: T[], position: number) => ({
  done: Math.min(position, deck.length),
  left: Math.max(0, deck.length - position),
});

/** True when this card is the item's first graded attempt in the session. */
export const firstAttempt = <T,>(deck: T[], position: number, id: (card: T) => string, graded: (card: T) => boolean) => {
  const card = deck[position];
  if (!card) return false;
  const key = id(card);
  return !deck.slice(0, position).some((earlier) => graded(earlier) && id(earlier) === key);
};

export default SessionProgress;
