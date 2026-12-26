import { Component, createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { writingMilestone } from '../utils/garden';
import type { HskLevel } from '../types';
import TopBar from '../components/TopBar';
import RiceGrid from '../components/RiceGrid';
import { LearningSessionShell } from '../components/learning';
import { FreeStrokes, WritingCard, WritingSummary, type WritingSummaryItem } from '../components/learning/writing';
import { useLearningStore } from '../components/LearningStoreContext';
import { groupCharacters, groupTitle, groupWords } from '../data/explorer';
import { vocabularyLevels } from '../data/vocabulary';
import type { SessionScope } from '@jiayou/learning/sessions';
import { STUDY_RULES, type ItemId } from '@jiayou/learning/types';
import { characterStore } from '../stores/characterStore';
import { createLearningSession, createSessionSummary } from '../stores/learningSessionStore';
import { type LearningStore } from '../stores/learningStore';
import { characterItemId, characterOf } from '@jiayou/learning/items';
import type { StrokeFocus } from '../screen';
import { glossHead } from '@jiayou/chinese';
import { spokenMeaning } from '@jiayou/chinese';
import { stopSpeech } from '../utils/speech';
import { loadCharactersOf, loadInstalledPacks, loadLevelWords } from '../utils/levelPacks';
import { indexRowFor } from '../utils/characterSearch';
import { characterOrWordStub } from '../utils/wordCharacter';

interface TrazosProps {
  onBack: (char?: string) => void;
  backLabel?: string;
  focus: StrokeFocus;
  onProgress?: (level: HskLevel) => void;
}

const isOneCharacter = (text: string) => [...text].length === 1;

const scopeOf = (focus: StrokeFocus): SessionScope => {
  switch (focus.kind) {
    case 'level':
      return { kind: 'all' };
    case 'group':
      return { kind: 'topics', topicIds: [focus.key] };
    case 'character':
      return { kind: 'item', itemId: characterItemId(focus.char) };
  }
};

/** The meaning line the stroke page has always shown: the gloss head, capitalized. */
const meaningOf = (char: string): { meaning: string; pinyin: string } => {
  const known = characterOrWordStub(char, characterStore.state.characters);
  if (!known) return { meaning: '', pinyin: '' };
  return { meaning: glossHead(spokenMeaning(known)).replace(/^./, (letter) => letter.toUpperCase()), pinyin: known.pinyin };
};

const outsideNote = (char: string) => indexRowFor(char)?.hsk_level
  ? 'Este carácter no está en tus niveles. Puedes calcarlo sin guardar la práctica.'
  : 'Este carácter no está en las listas HSK. Puedes calcarlo sin guardar la práctica.';

/**
 * A Trazos session (mode `strokes`): a new character is watched, then traced; a character due today
 * is written from memory, the only card that rates it. A list goes round by round, and each of its
 * new characters is also written from memory right after tracing it. The session controller plans,
 * evaluates and saves; leaving keeps every confirmed answer.
 */
const StrokeSession: Component<TrazosProps & { store: LearningStore; title: string; onNextRound: () => void }> = (props) => {
  const scope = scopeOf(props.focus);
  const group = props.focus.kind === 'group' ? props.focus.key : undefined;
  // A link opens before the catalog is here, which would drop an unfinished session, and a list borrows characters from levels nobody chose.
  const absent = characterStore.state.selectedLevels.filter((level) => !characterStore.hasLevel(level));
  const prepareWords = group === undefined
    ? absent.length ? Promise.allSettled(absent.map((level) => loadInstalledPacks([level]))).then(() => undefined) : undefined
    : loadLevelWords(vocabularyLevels).catch(() => undefined).then(() => loadCharactersOf(groupWords(group)));
  const session = createLearningSession({ mode: 'strokes', scope, store: props.store, prepareWords });
  const summary = createSessionSummary(session);
  onCleanup(stopSpeech);

  const currentChar = () => {
    const selection = session.view.selection;
    if (!selection) return undefined;
    return selection.kind === 'exercise' ? selection.exercise.answer?.characters : selection.card.answer.characters;
  };

  const empty = () => session.view.state === 'finished' && session.view.total === 0;
  const emptyPlan = createMemo(() => (empty() ? props.store.previewPlan('strokes', scope) : null));
  const leftOut = (reason: 'new-budget-day' | 'tomorrow-load' | 'content-unavailable' | 'not-in-pool') =>
    (emptyPlan()?.leftOutCounts[reason] ?? 0) > 0;
  const newPerDay = () => props.store.settings().newPerDay['character-writing'];

  const emptyTitle = () => {
    if (group !== undefined) return leftOut('content-unavailable') ? 'Faltan caracteres por descargar' : 'No hay caracteres que escribir';
    if (leftOut('new-budget-day')) return `Ya has empezado ${newPerDay()} caracteres nuevos hoy`;
    if (leftOut('tomorrow-load')) return 'Mañana ya tienes muchos repasos';
    return 'Todo al día';
  };
  const emptyBody = () => {
    if (group !== undefined) {
      return leftOut('content-unavailable') ? 'Conéctate y vuelve a abrir la lista.' : outsideNames() || 'Prueba con otra lista o cambia los filtros.';
    }
    if (leftOut('new-budget-day')) return 'Los caracteres nuevos vuelven mañana. Lo que ya has empezado se repasa cuando toca.';
    if (leftOut('tomorrow-load')) return 'Los caracteres nuevos vuelven cuando bajen los repasos.';
    if (leftOut('content-unavailable')) return 'Algunos caracteres todavía no están descargados en este dispositivo.';
    return 'No te quedan caracteres por escribir ahora.';
  };

  /** 娜 or 杨 come in names and have no HSK entry, so a list cannot plan them. */
  const outsideNames = () => {
    const chars = group === undefined ? [] : groupCharacters(group).outsideHsk;
    if (!chars.length) return '';
    return `${chars.join(', ')} no ${chars.length === 1 ? 'está' : 'están'} en HSK. Puedes ver sus trazos desde la palabra.`;
  };
  const upcoming = createMemo(() => (group !== undefined && session.view.state === 'finished' ? props.store.previewPlan('strokes', scope) : null));
  const missing = () => upcoming()?.writing?.unavailable ?? 0;
  const left = () => (upcoming()?.writing?.unwritten ?? 0) - missing();
  const nextRound = () => Math.min(left(), STUDY_RULES.writingRound);
  const roundNote = () => {
    if (group === undefined) return undefined;
    if (left() > 0) return left() === 1 ? 'Queda 1 carácter por escribir.' : `Quedan ${left()} caracteres por escribir.`;
    if (missing() > 0) return missing() === 1 ? 'Falta 1 carácter por descargar.' : `Faltan ${missing()} caracteres por descargar.`;
    return ['Has escrito todos los caracteres.', outsideNames()].filter(Boolean).join(' ');
  };

  const milestone = createMemo(() => {
    const id = session.sessionId();
    if (session.view.state !== 'finished' || !id || !props.onProgress) return;
    const tree = writingMilestone(props.store, id);
    if (tree) return {
      label: tree.stage === 1 ? 'Tu semilla ha brotado' : tree.label,
      level: tree.water.level,
      open: () => props.onProgress?.(tree.water.level),
    };
  });

  const summaryItems = (): WritingSummaryItem[] =>
    summary().items.map((item) => ({
      itemId: item.itemId,
      label: characterOf(item.itemId as ItemId) ?? item.content.contentId,
      results: item.results,
    }));

  const back = () => props.onBack(currentChar() ?? (props.focus.kind === 'character' ? props.focus.char : undefined));

  return (
    <div class="screen">
      <div class="animate-rise">
        <TopBar title={props.title} onBack={back} backLabel={props.backLabel ?? 'Volver'} />
      </div>
      <Show
        when={!empty()}
        fallback={
          <Show
            when={props.focus.kind === 'character' && props.focus.char}
            fallback={
              <div class="m-auto max-w-[18rem] text-center animate-rise [animation-delay:60ms]">
                <RiceGrid class="mx-auto h-16 w-16 text-ink-faint" />
                <p class="mt-3 font-display text-2xl font-semibold">{emptyTitle()}</p>
                <p class="mt-2 text-sm text-ink-soft">{emptyBody()}</p>
                <button type="button" class="btn-ink mt-6 h-12 px-8" onClick={back}>{props.backLabel ?? 'Volver'}</button>
              </div>
            }
          >
            {(char) => (
              <FreeStrokes
                character={char()}
                {...meaningOf(char())}
                note={leftOut('new-budget-day')
                  ? `Hoy ya has empezado ${newPerDay()} caracteres nuevos. Puedes ver sus trazos; mañana entra en tu práctica.`
                  : 'Ahora no toca practicarlo. Puedes ver sus trazos, pero esta vez no se guarda.'}
              />
            )}
          </Show>
        }
      >
        <LearningSessionShell
          view={session.view}
          actions={session.actions}
          streak={summary().consecutive}
          finished={
            <WritingSummary
              items={summaryItems()}
              milestone={milestone()}
              bestStreak={summary().bestStreak}
              pendingLeft={group === undefined ? props.store.pendingToday('character-writing') : 0}
              note={roundNote()}
              next={group === undefined ? undefined : {
                label: nextRound() === 0 ? 'Escribir otra ronda' : nextRound() === 1 ? 'Escribir el siguiente' : `Escribir los ${nextRound()} siguientes`,
                onStart: props.onNextRound,
              }}
              onClose={back}
              exitLabel={props.backLabel ?? 'Volver'}
            />
          }
        >
          <WritingCard view={session.view} actions={session.actions} />
        </LearningSessionShell>
      </Show>
    </div>
  );
};

/**
 * Trazos. The selected levels, a list or topic, or one character open a session. A character the pool does
 * not hold opens in free practice.
 */
const Trazos: Component<TrazosProps> = (props) => {
  const store = useLearningStore();
  const focus = props.focus;
  const title = () => (focus.kind === 'group' ? groupTitle(focus.key) : undefined) ?? 'Trazos';
  const [round, setRound] = createSignal(1);
  const single = focus.kind === 'character' && isOneCharacter(focus.char) ? focus.char : null;
  const freePractice = focus.kind === 'character' && (single === null || !store.inPool(characterItemId(single)));

  if (freePractice) {
    const char = focus.char;
    return (
      <div class="screen">
        <div class="animate-rise">
          <TopBar title={title()} onBack={() => props.onBack(char)} backLabel={props.backLabel ?? 'Volver'} />
        </div>
        <FreeStrokes character={char} {...meaningOf(char)} note={single ? outsideNote(single) : 'Solo se pueden practicar caracteres sueltos.'} />
      </div>
    );
  }
  return (
    <Show when={round()} keyed>
      {(_) => <StrokeSession {...props} store={store} title={title()} onNextRound={() => setRound((value) => value + 1)} />}
    </Show>
  );
};

export default Trazos;
