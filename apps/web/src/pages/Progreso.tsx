import { createMemo, createSignal, For, Show } from 'solid-js';
import { leadSense } from '@jiayou/content';
import { characterOf, itemKind, wordIdOf, wordItemId } from '@jiayou/learning/items';
import { activityStreak, firstRecalls, memoryStep, MEMORY_STEPS, reviewForecast, type MemoryStep } from '@jiayou/learning/progress';
import type { ItemId, SchedulerState } from '@jiayou/learning/types';
import ActivityCalendar from '../components/ActivityCalendar';
import { useLearningStore } from '../components/LearningStoreContext';
import RecallResult from '../components/learning/RecallResult';
import TopBar from '../components/TopBar';
import { findWord } from '../data/vocabulary';
import { inCharacterCatalog } from '../data/catalog';
import { vocabularyStore } from '../stores/vocabularyStore';
import { writtenFromMemory } from '../utils/characterProgress';
import { ALL_ID, WEAK_ID } from '../utils/wordSessions';
import type { HomeTarget } from '../screen';

type Kind = 'characters' | 'words';

/** Each step holds the ones above it, so the bars only get shorter. */
const STEPS: { from: MemoryStep; bar: string; characters: [string, string]; words: [string, string] }[] = [
  { from: 'learning', bar: 'bg-gold', characters: ['Vistos', 'Los has visto o escrito al menos una vez.'], words: ['Vistas', 'Las has estudiado al menos una vez.'] },
  { from: 'recalled', bar: 'bg-gold', characters: ['De memoria', 'Los has escrito bien en un repaso, sin verlos.'], words: ['Recordadas', 'Acertadas otro día y sin pistas.'] },
  { from: 'firm', bar: 'bg-jade', characters: ['Firmes', 'Aguantan una semana sin repasar.'], words: ['Firmes', 'Aguantan una semana sin repasar.'] },
  { from: 'mastered', bar: 'bg-jade', characters: ['Dominados', 'Aguantan tres semanas sin repasar.'], words: ['Dominadas', 'Aguantan tres semanas sin repasar.'] },
];
const rank = (step: MemoryStep) => MEMORY_STEPS.indexOf(step);
const WEEKDAY = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MAX_WEAK = 12;

/** How the learner is doing: characters or words, how well they hold, what comes back and what is hard. */
export default function Progreso(props: { onBack: () => void; onNavigate: (target: HomeTarget) => void }) {
  const store = useLearningStore();
  const [chosen, setChosen] = createSignal<Kind>();
  const [step, setStep] = createSignal(1);

  const activity = createMemo(() => store.activityByDay());
  const streak = createMemo(() => activityStreak(activity(), store.today()));
  const recalled = createMemo(() => new Set([...store.recalledItems(), ...writtenFromMemory(store)]));
  /** Everything ever studied, whatever the plan says now, so changing levels never lowers the figure. */
  const met = createMemo(() => {
    const out: Record<Kind, { itemId: ItemId; step: MemoryStep; weak: boolean }[]> = { characters: [], words: [] };
    for (const itemId of new Set(store.events().map(event => event.itemId))) {
      const status = store.status(itemId);
      if (status === 'new' && !store.met(itemId) && !recalled().has(itemId)) continue;
      const memory = memoryStep(status, store.state(itemId), recalled().has(itemId));
      out[itemKind(itemId) === 'character-writing' ? 'characters' : 'words'].push({ itemId, step: memory === 'new' ? 'learning' : memory, weak: status === 'weak' });
    }
    return out;
  });
  const atLeast = (kind: Kind, from: MemoryStep) => met()[kind].filter(item => rank(item.step) >= rank(from)).length;
  const kind = (): Kind => chosen() ?? (met().characters.length || !met().words.length ? 'characters' : 'words');
  const planned = createMemo(() => (kind() === 'characters'
    ? met().characters.map(row => row.itemId).filter(id => inCharacterCatalog(characterOf(id) ?? ''))
    : vocabularyStore.getSelectedWords().map(word => wordItemId(word.id))));
  const forecast = createMemo(() => reviewForecast(
    planned().map(id => store.state(id)).filter((state): state is SchedulerState => !!state), store.now(), store.dayRule()));
  const busiest = () => Math.max(1, ...forecast().map(day => day.count));
  /** Only what a session can hold now. A word of a level taken off the plan comes back with it. */
  const weak = createMemo(() => { const plan = new Set(planned()); return met()[kind()].filter(item => item.weak && plan.has(item.itemId)).map(item => item.itemId); });
  const look = () => STEPS[step()][kind()];

  const tile = (value: Kind, singular: string, plural: string) => {
    const n = () => atLeast(value, 'recalled');
    return (
      <button type="button" class="flex flex-col rounded-card border px-4 py-3.5 text-left leading-tight transition-colors" aria-pressed={kind() === value}
        classList={{ 'border-action bg-action text-on-action': kind() === value, 'border-line bg-surface text-ink': kind() !== value }} onClick={() => setChosen(value)}>
        <span class="block font-display text-[2.6rem] font-semibold leading-none tabular-nums">{n()}</span>
        <span class="mt-1 block text-sm">{n() === 1 ? singular : plural}</span>
      </button>
    );
  };

  return (
    <div class="screen">
      <TopBar title="Cifras" onBack={props.onBack} />
      <main class="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-6 no-scrollbar">
        <div class="mt-2 grid grid-cols-2 gap-2.5" role="group" aria-label="Qué ver">
          {tile('characters', 'carácter escrito de memoria', 'caracteres escritos de memoria')}
          {tile('words', 'palabra recordada', 'palabras recordadas')}
        </div>
        <Show when={met()[kind()].length} fallback={
          <section class="sheet mt-3 p-5 text-center">
            <p class="text-sm leading-relaxed text-ink-soft">{kind() === 'characters' ? 'Todavía no has escrito ningún carácter. Aquí verás cómo los vas recordando.' : 'Todavía no has estudiado ninguna palabra. Aquí verás cuáles recuerdas y cuáles te cuestan.'}</p>
            <button type="button" class="btn-ink mt-4 h-12 px-6" onClick={() => props.onNavigate(kind() === 'characters' ? { page: 'caracteres' } : { page: 'vocabulary-review', resume: true })}>
              {kind() === 'characters' ? 'Ver tus caracteres' : 'Empezar'}
            </button>
          </section>
        }>
          <section class="sheet mt-3 px-4 pb-3 pt-2" aria-label={kind() === 'characters' ? 'Cómo recuerdas los caracteres' : 'Cómo recuerdas las palabras'}>
            <For each={STEPS}>{(row, index) => {
              const n = () => atLeast(kind(), row.from);
              return (
                <button type="button" class="grid min-h-11 w-full grid-cols-[6.25rem_1fr_2.25rem] items-center gap-2.5 text-left text-[0.9375rem]" aria-pressed={step() === index()} onClick={() => setStep(index())}>
                  <span classList={{ 'font-semibold': step() === index() }}>{row[kind()][0]}</span>
                  <span class="h-3 overflow-hidden rounded-full bg-line/45" aria-hidden="true">
                    <span class={`block h-full rounded-full transition-[width] duration-300 ${row.bar}`} style={{ width: `${n() / met()[kind()].length * 100}%` }} />
                  </span>
                  <span class="text-right font-semibold tabular-nums">{n()}</span>
                </button>
              );
            }}</For>
            <p class="mt-1 border-t border-line/60 pt-2.5 text-sm leading-snug text-ink-soft" role="status">{look()[0]}. {look()[1]}</p>
          </section>

          <section class="mt-5" aria-labelledby="forecast-title">
            <h2 id="forecast-title" class="eyebrow">Repasos que vienen</h2>
            <Show when={forecast().some(day => day.count)} fallback={<p class="mt-2 text-sm text-ink-soft">Ninguno en los próximos siete días.</p>}>
              <ol class="mt-1 grid grid-cols-7 gap-1.5 text-center text-xs">
                <For each={forecast()}>{(entry, index) => {
                  const day = () => (index() === 0 ? 'Hoy' : WEEKDAY[new Date(`${entry.day}T12:00:00`).getDay()]);
                  return (
                    <li aria-label={`${day()}, ${entry.count} ${entry.count === 1 ? 'repaso' : 'repasos'}`}>
                      <span class="flex h-[4.5rem] flex-col justify-end" aria-hidden="true">
                        <span class="font-semibold tabular-nums" classList={{ 'text-ink-faint': !entry.count }}>{entry.count || '·'}</span>
                        <span class="mt-1 rounded-b-[3px] rounded-t-[7px] bg-jade" style={{ height: `${entry.count / busiest() * 2.9}rem` }} />
                      </span>
                      <span class="mt-1 block text-ink-soft" aria-hidden="true">{day()}</span>
                    </li>
                  );
                }}</For>
              </ol>
            </Show>
          </section>

          <Show when={weak().length}>
            <section class="mt-5" aria-labelledby="weak-title">
              <h2 id="weak-title" class="eyebrow">Te cuestan{weak().length > MAX_WEAK ? `, ${weak().length}` : ''}</h2>
              <ul class="mt-2 flex flex-wrap gap-2">
                <For each={weak().slice(0, MAX_WEAK)}>{itemId => {
                  const char = characterOf(itemId);
                  const word = char ? undefined : findWord(wordIdOf(itemId) ?? '');
                  const text = char ?? word?.simplified;
                  return (
                    <Show when={text}>
                      <li><button type="button" lang="zh-CN" class="min-h-[3.25rem] rounded-tile border border-line bg-surface px-3.5 font-hanzi text-[1.625rem] leading-none"
                        aria-label={word ? `Ver ${text}, ${leadSense(word.senses)}` : `Escribir ${text}`}
                        onClick={() => props.onNavigate(char ? { page: 'trazos', focus: { kind: 'character', char }, from: { page: 'progreso', figures: true } } : { page: 'vocabulario', wordId: wordIdOf(itemId)! })}>{text}</button></li>
                    </Show>
                  );
                }}</For>
              </ul>
              <button type="button" class="btn-ink mt-3 h-14 w-full" onClick={() => props.onNavigate(kind() === 'characters' ? { page: 'caracteres', filter: 'weak' } : { page: 'vocabulary-review', resume: false, practiceId: WEAK_ID })}>
                {kind() === 'characters' ? 'Practicar los que te cuestan' : 'Practicar las que te cuestan'}
              </button>
            </section>
          </Show>
          <Show when={kind() === 'words'}>
            <button type="button" class="btn-quiet mt-3 h-12 w-full" onClick={() => props.onNavigate({ page: 'vocabulary-review', resume: false, practiceId: ALL_ID })}>Repasar todo lo visto</button>
            <p class="mt-1.5 text-center text-xs text-ink-soft">Primero salen los repasos que te tocan, y esos cuentan. El resto es práctica libre.</p>
          </Show>
        </Show>
        <Show when={kind() === 'words'}><RecallResult rows={firstRecalls(store.events())} today={store.today()} weekly /></Show>
        <ActivityCalendar activity={activity()} streak={streak()} today={store.today()} events={store.events()} />
      </main>
    </div>
  );
}
