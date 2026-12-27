import { dictionaryPrepared } from './utils/hostedDictionary';
import { Component, createEffect, createMemo, createSignal, ErrorBoundary, lazy, Match, Suspense, onCleanup, onMount, Show, Switch, type JSX } from 'solid-js';
import { captureScreen } from './analytics';
import Acerca from './pages/Acerca';
import Opciones from './pages/Opciones';
import GardenProgress from './components/garden/GardenProgress';
import Progreso from './pages/Progreso';
import Home from './pages/Home';
import { recordBetaDay } from './utils/betaReport';
import Welcome from './pages/Welcome';
import { KEYS } from './persistence/keys';
import { storage } from './persistence/keyValue';
import { LEARNING_SETTINGS_KEY } from './persistence/learningSettings';
import Listas from './pages/Listas';
import { parentOf } from './data/explorer';
import {
  homeScreen,
  isFrontPage,
  initialBrowse,
  sectionOf,
  trazosScreen,
  type HomeTarget,
  type Section,
  type VocabularyBrowseState,
  type VocabularyPanel,
  type VocabularyScreen,
} from './screen';
import { createScreenHistory, practiceOrigin } from './createScreenHistory';
import { hasUsedApp, loadSelectedWords, readInstalledLevels } from './utils/levelPacks';
import RiceGrid from './components/RiceGrid';
import MistCurtain from './components/MistCurtain';
import SectionMenu from './components/SectionMenu';
import { vocabularyStore } from './stores/vocabularyStore';
import { useLearningStore } from './components/LearningStoreContext';

const Caracteres = lazy(() => import('./pages/Caracteres'));
const Trazos = lazy(() => import('./pages/Trazos'));
const Vocabulario = lazy(() => import('./pages/Vocabulario'));
const VocabularyReview = lazy(() => import('./pages/VocabularyReview'));

/**
 * Word screens read the learning log from IndexedDB. Until it is open they show a quiet loading
 * state, and if it cannot open, a way to try again. Character screens work meanwhile.
 */
const LearningGate: Component<{ children: JSX.Element }> = (props) => {
  const store = useLearningStore();
  const [retrying, setRetrying] = createSignal(false);
  const start = () => store.init().catch(() => {});
  onMount(() => void start());
  const retry = () => {
    setRetrying(true);
    void start().finally(() => setRetrying(false));
  };
  return (
    <Show when={store.ready()} fallback={
      <div class="screen">
        <Show when={store.error() && !retrying()} fallback={
          <div class="m-auto text-center" role="status">
            <RiceGrid class="mx-auto h-16 w-16 text-ink-faint" />
            <p class="mt-3 text-sm text-ink-soft">Abriendo tu progreso…</p>
          </div>
        }>
          <div class="m-auto max-w-[18rem] text-center" role="alert">
            <p class="font-display text-xl font-semibold">No se puede abrir tu progreso</p>
            <p class="mt-2 text-sm text-ink-soft">Este navegador no deja usar el almacenamiento de la app. Si estás en una ventana privada, prueba en una normal.</p>
            <button type="button" class="btn-ink mt-6 h-12 w-full px-8" onClick={retry}>Reintentar</button>
          </div>
        </Show>
      </div>
    }>
      {props.children}
    </Show>
  );
};

const installedChoice = () => readInstalledLevels();

export const initialGate = (): 'welcome' | 'choose' | 'app' => {
  if (installedChoice() || hasUsedApp()) return 'app';
  try {
    if ([KEYS.studyLists, KEYS.personalLists, LEARNING_SETTINGS_KEY].some(key => storage.read(key) !== null)) return 'app';
  } catch {
    return 'app';
  }
  return 'welcome';
};

const App: Component = () => {
  const store = useLearningStore();
  onMount(() => recordBetaDay(store.today()));
  const { screen, push, replace, back, isBelow, cameFrom, goHome, openSection } = createScreenHistory();
  let priorPage = screen().page;
  createEffect(() => {
    const page = screen().page;
    if (page === 'home' && priorPage === 'vocabulary-review' && dictionaryPrepared()) location.reload();
    priorPage = page;
  });
  const vocabulary = createMemo(() => {
    const current = screen();
    return current.page === 'vocabulario' ? current : undefined;
  });
  const browse = createMemo(() => vocabulary()?.browse ?? initialBrowse(vocabulary()?.topic));
  const changeBrowse = (next: VocabularyBrowseState) => {
    const current = vocabulary();
    if (!current || current.wordId || current.panel) return;
    const target: VocabularyScreen = { page: 'vocabulario', browse: next };
    const before = browse();
    if (before.topic === next.topic && before.choosingTopic === next.choosingTopic) {
      replace(target, before.filter === next.filter);
      return;
    }
    const parent = parentOf(before.topic)?.id;
    if (parent && parent === next.topic) {
      // A subtopic opened from the Temas index has the index below, not its theme.
      if (isBelow(target)) back(target);
      else replace(target);
    } else if (parent && parent === parentOf(next.topic)?.id) replace(target);
    else push(target);
  };
  const changePanel = (panel?: VocabularyPanel) => {
    const current = vocabulary();
    if (!current) return;
    if (!panel) {
      if (current.panel) back({ ...current, panel: undefined });
    } else if (current.panel) replace({ ...current, panel });
    else push({ ...current, panel });
  };
  const selectWord = (wordId?: string) => {
    const current = vocabulary();
    if (!current) return;
    if (!wordId) {
      back(current.returnTo ? homeScreen : { page: 'vocabulario', browse: browse() });
      return;
    }
    const next: VocabularyScreen = { page: 'vocabulario', wordId, browse: browse() };
    if (current.panel) replace(next);
    else push(next);
  };
  const [gate, setGate] = createSignal(initialGate());

  const visiblePage = createMemo(() => gate() === 'choose' ? 'listas' : screen().page);
  createEffect(() => { if (gate() !== 'welcome') captureScreen(visiblePage()); });
  const openStrokes = (char: string) => {
    const current = screen();
    const from = current.page === 'vocabulario' && current.panel ? { ...current, panel: undefined } : current;
    const open = from === current ? push : replace;
    open({ page: 'trazos', focus: { kind: 'character', char }, from });
  };

  const navigate = (target: HomeTarget) => {
    push(target.page === 'vocabulario' && target.wordId ? { ...target, returnTo: 'home' } : target);
  };

  const progressPage = () => {
    const current = screen();
    return current.page === 'progreso' ? current : undefined;
  };
  const openWater = () => {
    const current = screen();
    return current.page === 'home' ? current.water : undefined;
  };
  const optionsSection = () => {
    const current = screen();
    return current.page === 'opciones' ? current.section : undefined;
  };
  const charactersPage = () => {
    const current = screen();
    return current.page === 'caracteres' ? current : undefined;
  };
  const section = createMemo(() => sectionOf(screen()));
  const chooseSection = (next: Section) => {
    if (next === 'hoy') return isFrontPage(screen()) ? undefined : goHome();
    if (next === section()) return;
    if (next === 'caracteres') return openSection({ page: 'caracteres' });
    if (next === 'progreso') return openSection({ page: 'progreso', level: vocabularyStore.studiedLevels()[0] });
    openSection({ page: 'vocabulario', topic: next === 'temas' });
  };

  const openLists = () => {
    setGate('choose');
  };

  onMount(() => {
    const retry = () => { if (gate() === 'app') void loadSelectedWords().catch(() => {}); };
    window.addEventListener('online', retry);
    onCleanup(() => window.removeEventListener('online', retry));
  });

  return (
    <div class="app w-full">
      <Show
        when={gate() === 'app'}
        fallback={
          <Show when={gate() === 'choose'} fallback={
            <LearningGate>
              <Welcome onFinish={(study) => {
                if (study && screen().page === 'home') push({ page: 'vocabulary-review', resume: false });
                setGate('app');
                if (!study) void loadSelectedWords().catch(() => {});
              }} />
            </LearningGate>
          }>
            <Listas onDone={() => setGate('app')} onCancel={() => setGate('app')} />
          </Show>
        }
      >
      <ErrorBoundary fallback={
        <div class="screen items-center justify-center gap-4" role="alert">
          <p>No se pudo abrir esta pantalla.</p>
          <button type="button" class="btn-ink h-12 px-8" onClick={() => location.reload()}>Volver a cargar</button>
        </div>
      }>
      <Suspense fallback={<div class="screen items-center justify-center" role="status">Cargando…</div>}>
      <Switch>
        <Match when={trazosScreen(screen())} keyed>
          {(s) => (
            <Trazos
              focus={s.focus}
              onProgress={level => replace({ page: 'progreso', level })}
              // A word session returns to its card; anything else goes back where it came from.
              onBack={() => {
                const from = s.from;
                back(from.page === 'vocabulary-review' ? { ...from, resume: true } : from);
              }}
              backLabel="Volver"
            />
          )}
        </Match>
        <Match when={screen().page === 'acerca'}>
          <Acerca onBack={() => back({ page: 'opciones' })} />
        </Match>
        {/* Outside the gate: the development reset closes the store and must not unmount the page. */}
        <Match when={screen().page === 'opciones'}>
          <Opciones section={optionsSection()} onBack={() => (optionsSection() ? back({ page: 'opciones' }) : goHome())}
            onOpen={section => push({ page: 'opciones', section })} onManageLists={openLists} onAbout={() => push({ page: 'acerca' })} />
        </Match>
        <Match when={true}>
        <LearningGate>
        <Switch>
        <Match when={screen().page === 'progreso'}>
          <Show when={progressPage()?.figures} fallback={
            <GardenProgress level={progressPage()?.level ?? 1}
              onSelect={level => replace({ page: 'progreso', level })}
              onFigures={() => push({ page: 'progreso', figures: true, level: progressPage()?.level })} />
          }>
            <Progreso onBack={() => back({ page: 'progreso', level: progressPage()?.level })} onNavigate={navigate} />
          </Show>
        </Match>
        <Match when={charactersPage()}>
          {page => <Caracteres browse={page()} onBrowse={next => replace(next)} onWriteOne={openStrokes}
            onWrite={focus => push({ page: 'trazos', focus, from: screen() })} />}
        </Match>
        <Match when={screen().page === 'home'}>
          <Home water={openWater()} onNavigate={navigate} onLeaveWater={() => back(homeScreen)} />
        </Match>
        <Match when={screen().page === 'vocabulario'}>
          <Vocabulario
            onBack={parent => back(cameFrom('home') ? homeScreen : { page: 'vocabulario', browse: parent })}
            onStrokes={openStrokes}
            browse={browse()}
            onBrowse={changeBrowse}
            panel={vocabulary()?.panel}
            onPanel={changePanel}
            wordId={vocabulary()?.wordId}
            onSelect={selectWord}
            onPractice={practiceId => push({ page: 'vocabulary-review', resume: true, practiceId })}
            onWrite={key => push({ page: 'trazos', focus: { kind: 'group', key }, from: screen() })}
          />
        </Match>
        <Match when={screen().page === 'vocabulary-review'}>
          {/* Keyed so "Aprender 10 palabras" from an ended session starts a fresh one. */}
          <Show when={(() => { const s = screen(); return s.page === 'vocabulary-review' ? s : undefined; })()} keyed>
          {review => <VocabularyReview
            onProgress={level => replace({ page: 'progreso', level })}
            onPractice={practiceId => {
              const open = practiceId === review.practiceId ? replace : push;
              open({ page: 'vocabulary-review', resume: false, ...(practiceId ? { practiceId } : {}) });
            }}
            practiceId={review.practiceId}
            resume={review.resume}
            brief={review.brief}
            fromRiver={cameFrom('home')}
            onBack={() => {
              // From the river everything returns to it. Any other topic session returns to its saved list.
              if (cameFrom('home')) return back(homeScreen);
              const origin = practiceOrigin(review.practiceId);
              if (origin.page === 'home') goHome();
              else back(origin);
            }}
            onStrokes={openStrokes}
          />}
          </Show>
        </Match>
        </Switch>
        </LearningGate>
        </Match>
      </Switch>
      </Suspense>
      </ErrorBoundary>
      {/* A session opened before the log is ready would show the error of an answer nobody gave. */}
      <Show when={store.ready() && section()}><SectionMenu active={section()} onOpen={chooseSection} /></Show>
      <MistCurtain />
      </Show>
    </div>
  );
};

export default App;
