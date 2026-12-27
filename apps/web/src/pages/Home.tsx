import { batch, createEffect, createMemo, createResource, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { activityStreak } from '@jiayou/learning/progress';
import { addLocalDays } from '@jiayou/learning/scheduler';
import Icon from '../components/Icon';
import { useLearningStore } from '../components/LearningStoreContext';
import LevelPanel, { type LevelLoad } from '../components/river/LevelPanel';
import RiverMap from '../components/river/RiverMap';
import StepPanel from '../components/river/StepPanel';
import { hskListId, listLabel } from '../data/lists';
import { levelWords } from '../data/vocabulary';
import type { Water } from '../data/waters';
import { groupScreen, type HomeTarget } from '../screen';
import { vocabularyStore } from '../stores/vocabularyStore';
import type { HskLevel } from '../types';
import { addLevelToToday, downloadState, loadLevelWords, saveStudyMedia } from '../utils/levelPacks';
import { throughMist } from '../utils/mistCurtain';
import { levelMist, waterView, type WaterView } from '../utils/mistMap';
import { createGarden } from '../utils/garden';
import { createReveal, stillMotion } from '../utils/motion';
import { dueIn, riverStart, waterOf, waterStart, type RiverStart } from '../utils/riverStart';
import { ALL_ID } from '../utils/wordSessions';

/** What the map last showed, so coming back from a session shows the mist moving, and the water it went to. */
let lastViews: readonly WaterView[] | undefined;
let lastAim: Water | undefined;

/** The river: every HSK level as a water, and one button for what comes next. */
export default function Home(props: { water?: HskLevel; onNavigate: (target: HomeTarget) => void; onLeaveWater: () => void }) {
  const store = useLearningStore();
  const garden = createGarden(store);
  const [sessions] = createResource(() => store.ready(), async () => (await store.activeSessions()).filter((session) => session.mode !== 'strokes'));
  const paused = () => sessions.state === 'ready' ? sessions() : [];

  const levels = createMemo(() => garden().map((tree) => {
    const { water, mist } = tree;
    const planned = vocabularyStore.isSelected(hskListId(water.level));
    return {
      tree, water, planned, mist,
      due: planned ? dueIn(levelWords(water.level), store) : 0,
    };
  }));

  const before = lastViews;
  const moving = createReveal(1500, 700);
  const views = createMemo(() => levels().map(({ water, mist }, index) => {
    const now = waterView(water, mist);
    const from = before?.[index] ?? now;
    const between = (part: 'thin' | 'clear') => from[part] + (now[part] - from[part]) * moving();
    return { water, thin: between('thin'), clear: between('clear') };
  }));
  onCleanup(() => { lastViews = levels().map(({ water, mist }) => waterView(water, mist)); });

  /** Coming back from a session the camera starts close to its water and pulls away. */
  const [returning, setReturning] = createSignal(!props.water && !!lastAim && !stillMotion());
  const [crossing, setCrossing] = createSignal(false);
  const [aim, setAim] = createSignal(waterOf(props.water) ?? lastAim);
  lastAim = undefined;
  onMount(() => {
    if (!returning()) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setReturning(false)));
    onCleanup(() => cancelAnimationFrame(frame));
  });
  const level = createMemo(() => levels().find(({ water }) => water.level === props.water));
  createEffect(() => { const open = waterOf(props.water); if (open) setAim(open); });
  let page!: HTMLDivElement;
  /** Leaving a water gives the focus back to its label, once the camera lets it take taps again. */
  createEffect(on(() => props.water, (now, before) => {
    if (before && !now) requestAnimationFrame(() => page.querySelector<HTMLElement>(`[data-level="${before}"]`)?.focus({ preventScroll: true }));
  }));
  const near = () => crossing() ? 'through' : props.water || returning() ? 'near' : 'far';

  const cross = (target: HomeTarget, water: Water | undefined, beforeOpening?: () => void) => {
    batch(() => { if (water) setAim(water); setCrossing(!!water); });
    throughMist(() => { lastAim = water; beforeOpening?.(); props.onNavigate(target); }, () => setCrossing(false));
  };
  /** Always asks to resume, so a tap never throws away a session left halfway. With none stored it is planned anew. */
  const go = (start: RiverStart, over?: Water) => {
    if (start.kind === 'missing') return void saveStudyMedia();
    if (start.kind === 'review-all') return cross({ page: 'vocabulary-review', resume: true, practiceId: ALL_ID }, over);
    const practiceId = start.kind === 'today' ? undefined : start.practiceId;
    const joining = start.kind === 'round' && start.joins ? start.water.level : undefined;
    cross({ page: 'vocabulary-review', resume: true, ...(practiceId ? { practiceId } : {}) }, over ?? start.water, () => {
      if (joining) void addLevelToToday(joining);
    });
  };

  const next = createMemo(() => riverStart(paused(), store));

  const [load, setLoad] = createSignal<LevelLoad>('here');
  const fetchLevel = (wanted: HskLevel) => {
    if (levelMist(wanted, store).downloaded) return setLoad('here');
    setLoad('loading');
    void loadLevelWords([wanted]).then(() => 'here' as const, () => 'failed' as const).then((result) => { if (props.water === wanted) setLoad(result); });
  };
  createEffect(on(() => props.water, (wanted) => { if (wanted) fetchLevel(wanted); }));

  const levelStart = createMemo(() => {
    const open = level();
    return open && waterStart(open.water, paused(), store);
  });
  const levelNote = () => {
    const [open, start] = [level(), levelStart()];
    if (!open || !start || !('round' in start)) return undefined;
    if (start.kind !== 'round') {
      const others = [...new Set(start.round.words.flatMap((word) => word.level ?? []))].filter((other) => other !== open.water.level);
      return others.length ? `Es tu sesión de hoy, que también trae palabras de ${listLabel(others.map(hskListId))}.` : undefined;
    }
    const waiting = store.pendingToday();
    if (start.joins) {
      return start.free && waiting
        ? `Las palabras de HSK ${open.water.level} aparecerán en Hoy. Esta ronda es libre porque tienes ${waiting === 1 ? '1 repaso pendiente' : `${waiting} repasos pendientes`}.`
        : `Al empezar, las palabras de HSK ${open.water.level} aparecerán en tus repasos.`;
    }
    if (!start.free) return undefined;
    return waiting > open.due
      ? 'Con repasos pendientes, las palabras nuevas de aquí son práctica libre.'
      : 'Hoy ya no caben más nuevas en tus repasos, así que esto es práctica libre.';
  };

  const activity = createMemo(() => store.activityByDay());
  const streak = createMemo(() => activityStreak(activity(), store.today()));
  const practisedToday = () => (activity()[store.today()] ?? 0) > 0;
  const resting = () => practisedToday() && (next().kind === 'round' || next().kind === 'review-all');
  const line = () => {
    if (resting()) {
      const tomorrow = store.pendingTomorrow('word-meaning');
      return `Hecho por hoy.${tomorrow ? ` Mañana te ${tomorrow === 1 ? 'espera 1 repaso' : `esperan ${tomorrow} repasos`}.` : ''}`;
    }
    if (next().kind === 'today' && store.previewPlan('today')?.comeback) return 'Vuelve con calma. Empiezas por las palabras que mejor recuerdas.';
    if (!practisedToday() && streak().days > 0) {
      const saved = streak().saved.at(-1) === addLocalDays(store.today(), -1);
      return `${saved ? 'Ayer un comodín guardó tu racha. ' : ''}Practica hoy y llegas a ${streak().days + 1} días.`;
    }
    if (next().kind !== 'halfway' && garden().every(tree => tree.stage === null)) return 'Elige un nivel para descubrir tu primera semilla.';
    return undefined;
  };
  const started = () => {
    const start = next();
    return 'water' in start && !!start.water && levelMist(start.water.level, store).met > 0;
  };
  const alert = () => {
    const missing = vocabularyStore.missingLabel();
    return missing && downloadState().state !== 'downloading'
      ? { text: `Faltan por bajar las palabras de ${missing}.`, onRetry: () => void saveStudyMedia() }
      : undefined;
  };

  return (
    <div class="river" ref={page}>
      <RiverMap levels={levels()} views={views()} aim={aim()} near={near()} onOpen={(water) => props.onNavigate({ page: 'home', water: water.level })} />
      <div class="river-clouds" classList={{ 'river-clouds-passing': !!props.water }} aria-hidden="true"><span /><span /><span /></div>
      <header class="river-header">
        <Show when={props.water} fallback={<>
          <img src="/icon.svg" alt="" class="h-9 w-9 shrink-0 rounded-[0.65rem] shadow-lift" />
          <h1 class="min-w-0 flex-1 font-sans text-[1.25rem] font-semibold tracking-tight">Jiāyóu</h1>
          <button type="button" class="btn-quiet h-11 shrink-0 gap-1 px-2.5 text-sm tabular-nums sm:px-3.5" onClick={() => props.onNavigate({ page: 'progreso', level: vocabularyStore.studiedLevels()[0] })}
            aria-label={streak().days ? `Mi progreso, racha de ${streak().days} ${streak().days === 1 ? 'día' : 'días'}` : 'Mi progreso'}>
            Mi progreso
            <Show when={streak().days}>
              <Icon name="flame" size={16} class={practisedToday() ? 'text-seal' : 'text-ink-faint'} />{streak().days}
            </Show>
          </button>
          <button type="button" class="btn-quiet h-11 w-11 shrink-0 p-0" aria-label="Opciones" onClick={() => props.onNavigate({ page: 'opciones' })}>
            <Icon name="sliders" size={20} />
          </button>
        </>}>
          <button type="button" class="btn-quiet h-11 pl-2.5 pr-4 text-[0.9375rem]" onClick={() => props.onLeaveWater()}><Icon name="back" size={20} />El río</button>
          <button type="button" class="btn-quiet ml-auto h-11 px-3 text-sm" onClick={() => props.onNavigate({ page: 'progreso', level: props.water })}>Mi progreso</button>
        </Show>
      </header>
      <div class="river-foot">
        <Show when={level()} fallback={
          <Show when={sessions.state !== 'pending'}><StepPanel start={next()} started={started()} line={line()} resting={resting()} alert={alert()} onGo={() => go(next())} /></Show>
        }>{(open) => (
          <LevelPanel level={open()} start={levelStart()!} note={levelNote()} load={load()}
            onStart={() => go(levelStart()!, open().water)}
            onRetry={() => fetchLevel(open().water.level)}
            onWrite={() => props.onNavigate({ page: 'trazos', focus: { kind: 'group', key: `level-${open().water.level}` }, from: { page: 'home', water: open().water.level } })}
            onWords={() => props.onNavigate(groupScreen(`level-${open().water.level}`)!)} />
        )}</Show>
      </div>
    </div>
  );
}
