import { createMemo, For, Show } from 'solid-js';
import { wordItemId } from '@jiayou/learning/items';
import { activityStreak, firstRecalls } from '@jiayou/learning/progress';
import ActivityCalendar from '../components/ActivityCalendar';
import { useLearningStore } from '../components/LearningStoreContext';
import RecallResult from '../components/learning/RecallResult';
import TopBar from '../components/TopBar';
import { vocabularyStore } from '../stores/vocabularyStore';
import { nextReviewsLabel, STEP_LABEL, summarizeLearning } from '../utils/progressSummary';
import { WEAK_ID } from '../utils/wordSessions';
import type { HomeTarget } from '../screen';

export default function Progreso(props: { onBack: () => void; onNavigate: (target: HomeTarget) => void }) {
  const store = useLearningStore();
  const rows = createMemo(() => firstRecalls(store.events()));
  const plan = createMemo(() => vocabularyStore.getSelectedWords());
  const coverage = (words: readonly { id: string }[]) => {
    const ids = words.map(word => wordItemId(word.id));
    const summary = summarizeLearning(ids, store);
    return { ...summary, seen: ids.length - summary.fresh };
  };
  const total = createMemo(() => coverage(plan()));
  const levels = createMemo(() => vocabularyStore.getLists().filter(list => vocabularyStore.isSelected(list.id)));
  /** "3 dominadas", "8 firmes", "12 recordadas", without the empty steps. */
  const steps = (counts: { mastered: number; firm: number; recalled: number }) =>
    (['mastered', 'firm', 'recalled'] as const).filter(step => counts[step] > 0)
      .map(step => `${counts[step]} ${STEP_LABEL[step][counts[step] === 1 ? 'one' : 'many'][0]}`);
  const empty = () => {
    const next = nextReviewsLabel(total());
    if (store.pendingToday()) return 'Ya tienes palabras para repasar en Hoy.';
    return next ? `Aquí verás cómo te fue en tu primer repaso. ${next}` : 'Aquí verás tu primer repaso cuando vuelvas a practicar una palabra otro día.';
  };

  return (
    <div class="screen">
      <TopBar title="Mi progreso" onBack={props.onBack} />
      <main class="min-h-0 flex-1 overflow-y-auto pb-5">
        <RecallResult rows={rows()} today={store.today()} weekly empty={empty()} />
        <ActivityCalendar activity={store.activityByDay()} streak={activityStreak(store.activityByDay(), store.today())} today={new Date(store.now())} />
        <section class="sheet mt-5 p-4" aria-labelledby="plan-title">
          <div class="flex items-center justify-between">
            <h2 id="plan-title" class="font-display text-lg font-semibold">Plan actual</h2>
            <button type="button" class="btn-quiet h-11 px-4" onClick={() => props.onNavigate({ page: 'opciones' })}>Mi plan</button>
          </div>
          <p class="mt-2 text-sm text-ink-soft">{vocabularyStore.listLabel()}</p>
          <p class="mt-1 font-display text-2xl font-semibold">{total().seen} de {total().total} palabras vistas</p>
          <div class="mt-2 flex flex-wrap gap-3 text-sm">
            <For each={steps(total())}>{label => <span class="text-jade">{label}</span>}</For>
          </div>
          <p class="mt-2 text-xs leading-relaxed text-ink-soft">Cada palabra sube de escalón al repasarla. Es recordada cuando la aciertas otro día sin pistas, firme cuando aguanta una semana y dominada cuando aguanta tres. Si olvidas una firme o una dominada, baja.</p>
          <Show when={vocabularyStore.missingLabel()}>
            <p role="status" class="mt-2 text-sm">Falta descargar {vocabularyStore.missingLabel()}. El total solo incluye palabras disponibles.</p>
          </Show>
          <Show when={levels().length > 1 || plan().length !== levels()[0]?.words.length}>
            <For each={levels()}>{list => {
              const stats = createMemo(() => coverage(list.words));
              return <div class="mt-3 border-t border-line pt-3 text-sm">
                <p class="font-semibold">{list.title}</p>
                <p>{[`${stats().seen} de ${list.total} vistas`, ...steps(stats())].join(' · ')}</p>
              </div>;
            }}</For>
          </Show>
          <Show when={total().weak}>
            <button type="button" class="btn-ink mt-4 h-12 w-full" onClick={() => props.onNavigate({ page: 'vocabulary-review', resume: false, practiceId: WEAK_ID })}>Repasar las que me cuestan</button>
          </Show>
        </section>
      </main>
    </div>
  );
}
