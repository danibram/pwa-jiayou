import { createMemo, createSignal, For, Show } from 'solid-js';
import { itemKind } from '@jiayou/learning/items';
import type { Streak } from '@jiayou/learning/progress';
import { addLocalDays, liveEvents } from '@jiayou/learning/scheduler';
import type { ItemId, LearningEvent, LocalDay } from '@jiayou/learning/types';
import Icon from './Icon';

interface ActivityCalendarProps {
  activity: Record<string, number>;
  events: readonly LearningEvent[];
  streak?: Streak;
  today: LocalDay;
  headingId?: string;
}

const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const monthLabel = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayLabel = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dateOf = (day: LocalDay) => new Date(day + 'T12:00:00Z');
const mondayOffset = (day: LocalDay) => (dateOf(day).getUTCDay() + 6) % 7;
const days = (n: number) => n === 1 ? '1 día' : `${n} días`;
const monthStart = (day: LocalDay) => addLocalDays(day, 1 - dateOf(day).getUTCDate());

/** One mark per practice day. Repeating an item never makes its mark larger. */
function monthPractice(events: readonly LearningEvent[], first: LocalDay, end: LocalDay) {
  const items = new Map<LocalDay, Set<ItemId>>();
  for (const event of liveEvents(events)) {
    if (event.localDay < first || event.localDay >= end) continue;
    const set = items.get(event.localDay) ?? new Set<ItemId>();
    set.add(event.itemId);
    items.set(event.localDay, set);
  }
  return items;
}

export default function ActivityCalendar(props: ActivityCalendarProps) {
  const [view, setView] = createSignal<LocalDay>();
  const [picked, setPicked] = createSignal<LocalDay>();
  const current = () => monthStart(props.today);
  const first = createMemo(() => view() ?? current());
  const end = createMemo(() => monthStart(addLocalDays(first(), 31)));
  const active = createMemo(() => Object.keys(props.activity).filter(day => day <= props.today && props.activity[day] > 0).sort());
  const month = createMemo(() => {
    const n = dateOf(addLocalDays(end(), -1)).getUTCDate();
    return Array.from({ length: n }, (_, i) => addLocalDays(first(), i));
  });
  const marked = (day: LocalDay) => (props.activity[day] ?? 0) > 0 && day <= props.today;
  const count = () => month().filter(marked).length;
  const monthSummary = () => {
    if (!count()) return first() === current() ? 'Tu próxima sesión aparecerá aquí' : 'Mes de descanso';
    if (active().length === 1) return '1 día de práctica en total';
    return days(count()) + ' de práctica';
  };
  const week = createMemo(() => {
    const monday = addLocalDays(props.today, -mondayOffset(props.today));
    return active().filter(day => day >= monday).length;
  });
  const weekSummary = () => {
    if (!week()) return 'Una ronda breve también cuenta.';
    if (active().length === 1) return 'Tu primera marca en el calendario';
    return 'Esta semana has practicado ' + days(week());
  };
  const practiceNote = () => {
    if (marked(props.today) && active().length > 1 && !marked(addLocalDays(props.today, -1))) {
      return 'Hoy has retomado la práctica después de un descanso.';
    }
    return active().length ? 'Toca un día para ver qué practicaste.' : 'Cada día que practiques dejará un círculo de tinta.';
  };
  const items = createMemo(() => monthPractice(props.events, first(), end()));
  const saved = (day: LocalDay) => !marked(day) && props.streak?.saved.includes(day);
  const detail = (day: LocalDay) => {
    if (saved(day)) return 'Un comodín mantuvo tu racha.';
    if (!marked(day)) return day === props.today ? 'Una ronda breve también cuenta.' : 'Día de descanso';
    const ids = items().get(day);
    if (!ids?.size) return 'Practicaste chino';
    const chars = [...ids].filter(id => itemKind(id) === 'character-writing').length;
    const words = ids.size - chars;
    return [
      words && (words === 1 ? '1 palabra' : words + ' palabras'),
      chars && (chars === 1 ? '1 carácter' : chars + ' caracteres'),
    ].filter(Boolean).join(' · ');
  };
  const dateLabel = (day: LocalDay) => (day === props.today ? 'Hoy, ' : '') + dayLabel.format(dateOf(day));
  const move = (start?: LocalDay) => {
    setPicked(undefined);
    setView(start === current() ? undefined : start);
  };

  return (
    <section class="mx-auto mt-4 max-w-md text-center" aria-label="Calendario de práctica">
      <h2 id={props.headingId} class="eyebrow text-jade">Tu práctica</h2>
      <div class="my-1 flex items-center justify-between">
        <button class="btn-ghost h-11 w-11 shrink-0 rounded-full" aria-label="Mes anterior" type="button"
          disabled={!active().length || active()[0] >= first()} onClick={() => move(monthStart(addLocalDays(first(), -1)))}>
          <Icon name="prev" size={20} />
        </button>
        <div aria-live="polite">
          <h3 class="font-display text-xl min-[360px]:text-2xl font-semibold first-letter:uppercase">{monthLabel.format(dateOf(first()))}</h3>
          <p class="text-sm text-jade">{monthSummary()}</p>
        </div>
        <button class="btn-ghost h-11 w-11 shrink-0 rounded-full" aria-label="Mes siguiente" type="button"
          disabled={first() >= current()} onClick={() => move(end())}>
          <Icon name="next" size={20} />
        </button>
      </div>
      <div class="practice-month mt-4 grid grid-cols-7 items-center text-sm tabular-nums">
        <For each={LETTERS}>{letter => <span class="mb-1 text-xs text-ink-soft" aria-hidden="true">{letter}</span>}</For>
        <For each={month()}>{(day, i) => {
          const start = () => i() === 0 ? mondayOffset(day) + 1 : undefined;
          const size = () => 22 + Math.min(20, Math.sqrt(items().get(day)?.size ?? 1) * 4);
          return (
            <Show when={day <= props.today} fallback={
              <span class="text-ink-faint opacity-55" style={{ 'grid-column-start': start() }}>{i() + 1}</span>
            }>
              <button type="button" class="practice-date" style={{ 'grid-column-start': start() }}
                aria-label={dateLabel(day) + '. ' + detail(day)} aria-pressed={picked() === day}
                aria-current={day === props.today ? 'date' : undefined}
                onClick={() => setPicked(old => old === day ? undefined : day)}>
                <Show when={marked(day)}>
                  <span class="practice-ink" style={{ width: size() + 'px', transform: 'rotate(' + i() * 47 + 'deg)' }} />
                </Show>
                <span class="relative" classList={{ 'font-semibold': marked(day), 'text-gold-deep': saved(day) }}>{i() + 1}</span>
                <Show when={saved(day)}><span class="absolute bottom-1 h-1 w-1 rounded-full bg-gold" /></Show>
              </button>
            </Show>
          );
        }}</For>
      </div>
      <div class="mt-3 flex min-h-16 flex-col justify-center border-y border-line/70 py-2 text-sm" role="status">
        <Show when={picked()} fallback={
          <Show when={first() === current()} fallback={
            <button type="button" class="btn-ghost min-h-11 text-jade" onClick={() => move()}>Volver al mes actual</button>
          }>
            <p class="font-semibold">{weekSummary()}</p>
            <p class="text-ink-soft">{practiceNote()}</p>
          </Show>
        }>{day => (
          <>
            <p class="font-semibold first-letter:uppercase">{dateLabel(day())}</p>
            <p class="text-ink-soft">{detail(day())}</p>
          </>
        )}</Show>
      </div>
      <Show when={active().length}>
        <Show when={active().length > 1 || !count()}>
          <p class="mt-3 text-sm text-jade">{days(active().length)} de práctica en total</p>
        </Show>
        <p class="mt-2 text-balance text-xs leading-relaxed text-ink-soft">El círculo crece con cada palabra o carácter distinto que practicas ese día.</p>
      </Show>
      <Show when={props.streak && props.streak.days > 0}>
        <details class="text-sm text-ink-soft">
          <summary class="min-h-11 cursor-pointer py-3">{props.streak?.freezes === 1 ? '1 comodín disponible' : props.streak?.freezes + ' comodines disponibles'}</summary>
          <p class="text-balance">El punto dorado señala un descanso en el que un comodín mantuvo tu racha. Recibes uno cada 7 días de práctica y puedes guardar hasta 2.</p>
        </details>
      </Show>
    </section>
  );
}
