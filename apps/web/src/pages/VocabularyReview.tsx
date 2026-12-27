import { levelMist, mistLifts, waterView } from '../utils/mistMap';
import { agree, countNoun } from '../utils/countNoun';
import { Component, createMemo, createSignal, lazy, onCleanup, onMount, Show, Suspense } from 'solid-js';
import TopBar from '../components/TopBar';
import RiceGrid from '../components/RiceGrid';
import ScriptSwitch, { createHanziForms } from '../components/ScriptSwitch';
import { CardForms } from '../components/learning/parts';
import WordPeekSheet from '../components/WordPeekSheet';
import { firstRecalls } from '@jiayou/learning/progress';
import { LearningCard, LearningSessionShell } from '../components/learning';
import SessionSummary, { wordChip, type SummaryItemResult } from '../components/learning/summary/SessionSummary';
import { useLearningStore } from '../components/LearningStoreContext';
import { topicById } from '../data/topics';
import { loadLevelWords, loadWordsById } from '../utils/levelPacks';
import { allWords, findWord, vocabularyLevels, type VocabularyEntry } from '../data/vocabulary';
import { groupFilter, levelOfGroup } from '../data/explorer';
import { isWordRecalled } from '../utils/progressSummary';
import { wordItemId } from '@jiayou/learning/items';
import { leadSense } from '@jiayou/content';
import { stopSpeech } from '../utils/speech';
import { ALL_ID, MORE_ID, sessionTarget } from '../utils/wordSessions';
import { BRIEF_WORK_LIMIT, waterOf } from '../utils/riverStart';
import type { Water } from '../data/waters';
import WaterStrip from '../components/WaterStrip';
import { phrasesRead } from '../utils/phraseFocus';
import { learningSettings } from '../persistence/learningSettings';
import { createLearningSession, createSessionSummary } from '../stores/learningSessionStore';
import { vocabularyStore } from '../stores/vocabularyStore';
import type { ItemId } from '@jiayou/learning/types';
import { wordIdOf } from '@jiayou/learning/items';

interface Props {
  onProgress?: (level?: Water['level']) => void;
  onBack: () => void;
  onStrokes: (char: string) => void;
  /** Continue the stored session when it matches. False builds a new one; answers already given stay. */
  resume: boolean;
  brief?: boolean;
  practiceId?: string;
  /** The session was opened from the river, so leaving it goes back there. */
  fromRiver?: boolean;
  /** Starts another word session, for example `__more__` from an empty review. Undefined is Hoy. */
  onPractice?: (practiceId?: string) => void;
}

/** The catalog entry behind a word item, for what the card does not store: tiles, related words. */
const entryOf = (itemId: ItemId): VocabularyEntry | undefined => {
  const wordId = wordIdOf(itemId);
  return wordId === null ? undefined : findWord(wordId);
};

const WordDetails = lazy(() => import('../components/ReviewDetails').then(m => ({ default: m.WordDetails })));
const ReviewCharacter = lazy(() => import('../components/ReviewDetails').then(m => ({ default: m.ReviewCharacter })));

/** What is open over the session: a character or a word, one at a time. */
type Peek = { kind: 'char'; char: string } | { kind: 'word'; id: string };

/**
 * A word session: Hoy, Más palabras, a topic, Flojos, Repasar todo or one word. The learning session
 * controller plans, evaluates and saves; this page frames it and adds the catalog details. Leaving
 * keeps every confirmed answer, so the back button just leaves.
 */
const VocabularyReview: Component<Props> = (props) => {
  const store = useLearningStore();
  const target = sessionTarget(props.practiceId);
  const ownLevel = target.topicIds?.length === 1 ? levelOfGroup(target.topicIds[0]) : undefined;
  onMount(() => void WordDetails.preload().catch(() => {}));
  /** Some level could not download, so a topic may hold more words than this device knows of. */
  const [wordsMissing, setWordsMissing] = createSignal(false);
  const requested = target.topicIds ? loadLevelWords(ownLevel ? [ownLevel] : vocabularyLevels)
    : target.wordId ? loadWordsById([target.wordId]) : undefined;
  const prepareWords = requested?.catch(() => { setWordsMissing(true); });
  const session = createLearningSession({
    mode: target.mode, scope: target.scope, store, resume: props.resume, prepareWords,
    initialWorkLimit: props.brief && target.mode === 'today' ? BRIEF_WORK_LIMIT : undefined,
    checkKnown: learningSettings.settings().checkKnown,
  });
  const summary = createSessionSummary(session);
  onCleanup(stopSpeech);
  /** Sheets opened one from another, so the back arrow returns to the one before. */
  const [stack, setStack] = createSignal<Peek[]>([]);
  const peek = () => stack().at(-1);
  const push = (next: Peek) => setStack((open) => [...open, next].slice(-8));
  const setPeek = (next: Peek | undefined) => setStack(next ? [next] : []);
  const back = () => (stack().length > 1 ? () => setStack((open) => open.slice(0, -1)) : undefined);
  const openChar = (char: string) => push({ kind: 'char', char });
  const openWord = (id: string) => push({ kind: 'word', id });
  /** A word opened from the summary says how it went in the session. */
  const [peekNotes, setPeekNotes] = createSignal<Record<string, string>>({});
  const peekWord = (id: string) => vocabularyStore.findSelectedWord(id) ?? findWord(id);
  const onCard = () => ['presenting', 'feedback', 'saving', 'error'].includes(session.view.state) && !!session.view.selection;

  const currentEntry = createMemo(() => {
    const selection = session.view.selection;
    return selection ? entryOf(selection.itemId) : undefined;
  });
  const parentWord = () => {
    const parent = stack().at(-2);
    return parent?.kind === 'word' ? peekWord(parent.id) : currentEntry();
  };
  const forms = createHanziForms(() => currentEntry()?.simplified ?? '', () => currentEntry()?.traditional);
  const note = () => {
    // The card's own eyebrow says "Palabra nueva"; the progress line only names a topic.
    return target.mode === 'topic' ? target.heading : undefined;
  };

  const group = target.topicIds?.[0]?.split('~')[0];
  const list = group && (group.startsWith('level-') || group.startsWith('my-') || topicById(group)?.kind === 'collection');
  const exitLabel = () => target.wordId ? 'Volver a la palabra' : props.fromRiver ? 'Volver al río' : list ? 'Volver a la lista' : target.topicIds ? 'Volver al tema' : 'Volver al inicio';

  const taughtToday = () => store.newBudget(target.mode).taught;

  /** Nothing to plan: the plan that would start now says why. */
  const empty = () => session.view.state === 'finished' && session.view.total === 0;
  const emptyPlan = createMemo(() => (empty() ? store.previewPlan(target.mode, target.scope) : null));
  const leftOut = (reason: 'new-budget-day' | 'tomorrow-load' | 'pending-elsewhere' | 'not-in-pool' | 'content-unavailable') =>
    (emptyPlan()?.leftOutCounts[reason] ?? 0) > 0;
  const many = !!target.topicIds && target.topicIds.length > 1;
  const emptyTitle = () => {
    if (leftOut('not-in-pool')) return 'Esta palabra no está disponible';
    if (leftOut('new-budget-day')) return `Ya has aprendido ${countNoun(taughtToday(), 'word')} ${agree(taughtToday(), 'word', 'nuev')} hoy`;
    if (leftOut('pending-elsewhere')) return 'Primero, los repasos de hoy';
    if (leftOut('tomorrow-load')) return 'Mañana ya tienes muchos repasos';
    if (list) return 'Nada que practicar en esta lista';
    if (target.mode === 'topic') return `Nada que estudiar en ${many ? 'estos temas' : 'este tema'}`;
    if (target.mode === 'review-all') return 'Aún no hay palabras que repasar';
    if (target.mode === 'weak') return 'Todo al día';
    if (target.mode === 'more-words') return 'No quedan palabras nuevas';
    return 'Todo al día';
  };
  const emptyBody = () => {
    if (leftOut('not-in-pool')) return 'Comprueba la conexión y vuelve a buscarla.';
    if (leftOut('new-budget-day')) {
      return target.topicIds
        ? (list ? 'Esta lista te espera mañana.' : many ? 'Estos temas te esperan mañana.' : 'Este tema te espera mañana.')
        : 'Mañana podrás ver palabras nuevas. Si te apetece seguir, puedes repasar las que ya conoces.';
    }
    if (leftOut('pending-elsewhere')) return 'Tienes palabras pendientes en Hoy. Repásalas y después sigue aquí con las nuevas.';
    if (leftOut('tomorrow-load')) return 'Las palabras nuevas vuelven cuando bajen los repasos.';
    if (leftOut('content-unavailable')) return 'Algunas palabras todavía no están descargadas en este dispositivo.';
    // None of the words of a checked level that never arrived is in the plan, so nothing above says so.
    const missing = vocabularyStore.missingLabel();
    if (missing && target.mode !== 'weak') return `Las palabras de ${missing} no están descargadas en este dispositivo. Se descargarán cuando haya conexión.`;
    if (target.mode === 'topic') return 'Prueba a cambiar los filtros o comprueba la conexión para cargar las palabras.';
    if (target.mode === 'review-all') return 'El repaso solo pregunta las palabras que ya has visto. Empieza aprendiendo unas pocas.';
    if (target.mode === 'weak') return 'Tus próximas palabras para practicar aparecerán aquí.';
    if (target.mode === 'more-words') return 'Has visto todas las palabras de los niveles marcados. Empieza otro nivel en el río.';
    return 'No te quedan palabras para repasar ahora.';
  };
  /** The empty state's way forward: Hoy when it has work, learning when there is nothing to review, review when the cap is spent. */
  const emptyAction = (): { label: string; id?: string } | undefined => {
    if (!props.onPractice) return undefined;
    if (leftOut('pending-elsewhere')) return { label: 'Ir a Hoy' };
    if (target.mode === 'more-words' && leftOut('new-budget-day') && (store.previewPlan('review-all')?.cards.length ?? 0) > 0) return { label: 'Repasar palabras', id: ALL_ID };
    if (target.mode === 'review-all' && (store.previewPlan('more-words')?.counts.newItems ?? 0) > 0) return { label: 'Aprender palabras nuevas', id: MORE_ID };
    return undefined;
  };

  /** A finished topic or list says what is left of it and offers the next round. */
  const nextRound = createMemo(() => {
    if (!target.topicIds || !props.onPractice || session.view.state !== 'finished' || empty()) return undefined;
    const plan = store.previewPlan(target.mode, target.scope);
    if (!plan?.round) return undefined;
    const { unseen: left, teaches } = plan.round;
    const words = new Set(plan.cards.map((card) => card.itemId)).size;
    const note = left === 0 ? (wordsMissing() ? 'Has visto todas las palabras que hay en este dispositivo.' : 'Has visto todas las palabras.') : left === 1 ? 'Queda 1 palabra por ver.' : `Quedan ${left} palabras por ver.`;
    return { note, words, teaches: teaches > 0, onStart: () => props.onPractice?.(props.practiceId) };
  });
  const sessionRecalls = createMemo(() => session.view.state === 'finished'
    ? firstRecalls(store.events()).filter(row => row.sessionId === session.sessionId())
    : []);
  const stepsUp = createMemo(() => {
    const id = session.sessionId();
    if (session.view.state !== 'finished' || !id) return [];
    return store.stepsUp(id).flatMap(({ itemId, to }) => {
      const word = entryOf(itemId);
      return word ? [{ label: word.simplified, to }] : [];
    });
  });
  const recalled = createMemo(() => {
    const id = session.sessionId();
    return session.view.state === 'finished' && id ? store.newlyRecalled(id) : [];
  });
  const firstSeen = () => summary().items.filter((item) => item.firstSeen).map((item) => item.itemId);
  const mist = createMemo(() => session.view.state === 'finished' ? mistLifts(firstSeen(), recalled(), store) : []);
  /** The water of the first card. It stays for the whole session, also when Hoy mixes levels. */
  const water = createMemo<Water | undefined>((found) => found ?? waterOf(ownLevel ?? currentEntry()?.level));
  /** How far the session got, 0 to 1. */
  const reached = () => {
    const words = session.view.words;
    return words?.total ? Math.min(1, (words.progress ?? words.done) / words.total) : 0;
  };
  /** Where the topic or list stands after the session. */
  const groupProgress = createMemo(() => {
    if (!target.topicIds || session.view.state !== 'finished' || (ownLevel && mist().length)) return undefined;
    const filters = target.topicIds.map(groupFilter);
    const words = allWords().filter((word) => filters.some((matches) => matches(word)));
    return { title: target.heading, total: words.length, recalled: words.filter((word) => isWordRecalled(wordItemId(word.id), store)).length };
  });
  const phrases = createMemo(() => session.view.state === 'finished' && !empty()
    ? phrasesRead(firstSeen(), store) : []);
  const summaryItems = (): SummaryItemResult[] =>
    summary().items.map((item) => {
      const entry = entryOf(item.itemId);
      return { itemId: item.itemId, label: entry?.simplified ?? item.content.contentId, pinyin: entry?.pinyin, gloss: entry ? leadSense(entry.senses) : undefined, firstSeen: item.firstSeen, results: item.results };
    });
  const newWords = () => {
    const { taught, cap } = store.newBudget(target.mode);
    return { taught, budget: cap };
  };

  return (
    <div class="screen">
      <Show when={onCard() && water()}>{(open) => (
        <div class="session-water" aria-hidden="true">
          <WaterStrip class="h-full" view={{ ...waterView(open(), levelMist(open().level, store)), thin: reached() }} />
        </div>
      )}</Show>
      <div class="relative animate-rise">
        {/* On a card the back arrow lives in the progress row; the title bar comes back around it. */}
        <Show when={!onCard()}>
          <TopBar title={target.heading} onBack={props.onBack} backLabel="Volver" />
        </Show>
      </div>
      <Show when={!empty()} fallback={
        <div class="m-auto max-w-[18rem] text-center animate-rise [animation-delay:60ms]">
          <RiceGrid class="mx-auto h-16 w-16 text-ink-faint" />
          <p class="mt-3 font-display text-2xl font-semibold">{emptyTitle()}</p>
          <p class="mt-2 text-sm text-ink-soft">{emptyBody()}</p>
          <Show when={emptyAction()} fallback={<button type="button" class="btn-ink mt-6 h-12 px-8" onClick={() => props.onBack()}>{exitLabel()}</button>}>
            {(action) => <>
              <button type="button" class="btn-ink mt-6 h-12 w-full px-8" onClick={() => props.onPractice?.(action().id)}>{action().label}</button>
              <button type="button" class="btn-quiet mt-2 h-11 w-full px-6 text-sm" onClick={() => props.onBack()}>{exitLabel()}</button>
            </>}
          </Show>
        </div>
      }>
        <LearningSessionShell
          view={session.view}
          actions={session.actions}
          note={note()}
          streak={summary().consecutive}
          onBack={props.onBack}
          finished={
            <SessionSummary
              recalls={sessionRecalls()}
              stepsUp={stepsUp()}
              mist={mist()}
              phrases={phrases()}
              group={groupProgress()}
              todaySession={target.mode === 'today'}
              onContinueToday={target.mode === 'today' && session.view.state === 'finished' && store.previewPlan('today')?.cards.length
                ? props.onPractice : undefined}
              onProgress={props.onProgress && (() => props.onProgress?.(mist()[0]?.water.level ?? water()?.level))}
              recorded={summary().recorded}
              items={summaryItems()}
              alreadyKnown={summary().alreadyKnown}
              bestStreak={summary().bestStreak}
              onPractice={session.practiceAgain}
              practiceCount={session.view.practiceCount}
              nextRound={nextRound()}
              dueTomorrow={store.pendingTomorrow('word-meaning')}
              nextDueAt={summary().nextReviews[0]?.dueAt ?? null}
              newWords={newWords()}
              now={store.now()}
              onClose={() => props.onBack()}
              exitLabel={exitLabel()}
              onOpenItem={(itemId) => {
                const wordId = wordIdOf(itemId as ItemId);
                if (wordId === null) return;
                const item = summary().items.find((candidate) => candidate.itemId === itemId);
                const result = item && wordChip(item);
                setPeekNotes({ [wordId]: result ? `En esta sesión: ${result.text.toLowerCase()}` : 'Vista por primera vez' });
                setPeek({ kind: 'word', id: wordId });
              }}
            />
          }
        >
          <CardForms.Provider value={forms}>
            <LearningCard
              view={session.view}
              actions={session.actions}
              onCharacter={openChar}
              details={<Show when={currentEntry()}>{(entry) => (
                <>
                  <div class="text-center"><ScriptSwitch forms={forms} /></div>
                  <Suspense fallback={<p aria-busy="true">Cargando detalles…</p>}>
                    <WordDetails entry={entry()} onCharacter={openChar} onWord={openWord} />
                  </Suspense>
                </>
              )}</Show>}
            />
          </CardForms.Provider>
        </LearningSessionShell>
      </Show>
      <Show when={peek()} keyed>{(open) =>
        open.kind === 'char' ? (
          <ReviewCharacter char={open.char} currentWord={parentWord()} onCharacter={openChar} onWord={openWord}
            onBack={back()} onClose={() => setPeek(undefined)} onStrokes={props.onStrokes} />
        ) : (
          <Show when={peekWord(open.id)}>{(word) => (
            <WordPeekSheet word={word()} note={stack().length === 1 ? peekNotes()[word().id] : undefined} onCharacter={openChar} onBack={back()} onClose={() => setPeek(undefined)}>
              <WordDetails entry={word()} onCharacter={openChar} onWord={openWord} />
            </WordPeekSheet>
          )}</Show>
        )
      }</Show>
    </div>
  );
};

export default VocabularyReview;
