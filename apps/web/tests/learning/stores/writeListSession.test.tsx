import { IDBFactory } from 'fake-indexeddb';
import { fireEvent, screen, waitFor } from '@solidjs/testing-library';
import { createRoot } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseUserBackup, serializeBackup } from '@jiayou/learning/backup';
import { characterItemId, characterOf } from '@jiayou/learning/items';
import { DEFAULT_SESSION_SETTINGS } from '@jiayou/learning/sessions';
import hsk2Data from '../../../public/packs/hsk2.json';
import { characterLevel } from '../../../src/data/catalog';
import { groupCharacters } from '../../../src/data/explorer';
import { allWords } from '../../../src/data/vocabulary';
import Trazos from '../../../src/pages/Trazos';
import { characterStore, parseCharacterList } from '../../../src/stores/characterStore';
import { createLearningSession, type LearningSession } from '../../../src/stores/learningSessionStore';
import type { LearningStore, LearningStoreOptions } from '../../../src/stores/learningStore';
import { personalLists } from '../../../src/stores/personalLists';
import * as levelPacks from '../../../src/utils/levelPacks';
import { renderWithStore, testLearningStore } from '../../fixtures/learningStore';
import '../../fixtures/levelWords';
import { DAY, testClock, utcRule } from './fixtures';

vi.mock('../../../src/components/StrokeCanvas', () => ({
  default: (props: { mode: string; onComplete?: (mistakes: number) => void; api?: (api: object) => void }) => (
    <div ref={() => props.api?.({ play: () => {}, hint: () => {}, showAnswer: () => {}, restartQuiz: () => {} })} data-testid="canvas">
      <button type="button" onClick={() => props.onComplete?.(0)}>draw-0</button>
    </div>
  ),
}));

const LIST = 'my-trip';
const scope = { kind: 'topics' as const, topicIds: [LIST] };
let clock: ReturnType<typeof testClock>;
let factory: IDBFactory;
let stores: LearningStore[];

const open = async (options: LearningStoreOptions = {}) => {
  const store = testLearningStore({ indexedDB: factory, clock: clock.now, dayRule: utcRule, ...options });
  stores.push(store);
  await store.init();
  return store;
};
const write = async (store: LearningStore, over: Partial<Parameters<typeof createLearningSession>[0]> = {}) => {
  const session = createRoot(() => createLearningSession({ store, mode: 'strokes', scope, ...over }));
  await session.ready;
  return session;
};
/** Answers cards, drawing without mistakes, until the session ends or `count` are done. */
const draw = async (session: LearningSession, count = Infinity) => {
  const seen: string[] = [];
  while (session.view.state !== 'finished' && seen.length < count) {
    if (session.view.state === 'feedback') { session.actions.continue(); continue; }
    const selection = session.view.selection!;
    seen.push(`${selection.kind === 'exposure' ? 'watch' : selection.exercise.stage} ${characterOf(selection.itemId)}`);
    if (selection.kind === 'exposure') session.actions.continue();
    else session.actions.drawing({ mistakes: 0 });
    await session.idle();
  }
  if (session.view.state === 'feedback') { session.actions.continue(); await session.idle(); }
  return seen;
};
/** A personal list with one-character words, so the characters and their order are the ones named. */
const listOf = (...chars: string[]) => {
  const ids = chars.map((char) => {
    const word = allWords().find((entry) => entry.simplified === char);
    if (!word) throw new Error(`No word ${char}`);
    return word.id;
  });
  personalLists.save(ids[0], new Set([LIST]), [{ id: LIST, title: 'Viaje', wordIds: ids }]);
  expect(new Set(groupCharacters(LIST).study)).toEqual(new Set(chars));
  return groupCharacters(LIST).study;
};

beforeEach(() => {
  clock = testClock();
  factory = new IDBFactory();
  stores = [];
  characterStore.selectLevels([1]);
});
afterEach(() => {
  stores.forEach((store) => store.close());
  characterStore.removeLevel(2);
  characterStore.reset();
  localStorage.clear();
  personalLists.reload();
});

describe('an unfinished round', () => {
  it('goes on at the same card the same day, after closing the app', async () => {
    const [first, second] = listOf('八', '爱');
    expect(await draw(await write(await open()), 4)).toEqual([`watch ${first}`, `trace ${first}`, `memory ${first}`, `watch ${second}`]);
    stores[0].close();
    const again = await write(await open());
    expect(again.view.selection).toMatchObject({ itemId: characterItemId(second), exercise: { stage: 'trace' } });
    expect(await draw(again)).toEqual([`trace ${second}`, `memory ${second}`]);
  });

  it('rates once, the next day, the character traced the day before', async () => {
    const [first, second] = listOf('八', '爱');
    const store = await open();
    await draw(await write(store), 2);
    clock.advance(DAY);
    const seen = await draw(await write(store));
    expect(seen).toEqual([`memory ${first}`, `watch ${second}`, `trace ${second}`, `memory ${second}`]);
    expect(store.events().filter((event) => event.type === 'scheduled-review').map((event) => event.itemId)).toEqual([characterItemId(first)]);
  });
});

describe('an unfinished writing session', () => {
  const all = { scope: { kind: 'all' as const } };
  const level2 = parseCharacterList(hsk2Data, 2);

  it('resumes the general round after opening a single character and a list, even after reload', async () => {
    listOf('八', '爱');
    const store = await open();
    await draw(await write(store, all), 1);
    const before = (await store.activeSession('strokes'))!;
    const single = await write(store, { scope: { kind: 'item', itemId: characterItemId('爱') } });
    await single.idle();
    await (await write(store)).idle();
    expect((await store.activeSessions()).filter(s => s.mode === 'strokes')).toHaveLength(3);
    store.close();
    const reloaded = await open();
    const resumed = await write(reloaded, all);
    expect(resumed.view.selection?.itemId).toBe(before.queue[1].itemId);
    expect(await reloaded.activeSession('strokes')).toMatchObject({ id: before.id, position: 1 });
  });

  it('starts with HSK 1 and keeps the session when the level selection changes', async () => {
    characterStore.installCharacters(level2);
    characterStore.selectLevels([2]);
    const store = await open();
    await draw(await write(store, all), 1);
    const before = (await store.activeSession('strokes'))!;
    characterStore.selectLevels([1]);
    const again = await write(store, all);
    expect(await store.activeSession('strokes')).toMatchObject({ id: before.id, position: 1 });
    const queue = (await store.activeSession('strokes'))!.queue;
    expect(queue.length).toBeGreaterThan(0);
    expect(queue.every((entry) => characterLevel(characterOf(entry.itemId)!) === 1)).toBe(true);
    expect(characterLevel(characterOf(again.view.selection!.itemId)!)).toBe(1);
  });

  it('goes on when the learner adds a level', async () => {
    const store = await open();
    await draw(await write(store, all), 1);
    const before = (await store.activeSession('strokes'))!;
    characterStore.installCharacters(level2);
    characterStore.selectLevels([1, 2]);
    await write(store, all);
    expect((await store.activeSession('strokes'))!).toMatchObject({ id: before.id, position: 1 });
  });

  it('loads the level needed for a writing review before resuming the session', async () => {
    characterStore.installCharacters(level2);
    const store = await open();
    await draw(await write(store, { scope: { kind: 'topics', topicIds: ['level-2'] } }), 3);
    clock.advance(DAY);
    expect(store.previewPlan('strokes')!.counts.scheduled).toBe(1);
    await draw(await write(store, all), 1);
    const before = (await store.activeSession('strokes'))!;
    characterStore.removeLevel(2);
    expect(characterStore.hasLevel(2)).toBe(false);
    const load = vi.spyOn(levelPacks, 'loadInstalledPacks').mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      characterStore.installCharacters(level2);
    });
    renderWithStore(() => <Trazos focus={{ kind: 'level' }} onBack={() => {}} />, store);
    await waitFor(() => expect(screen.getByTestId('canvas')).toBeTruthy());
    expect(load).toHaveBeenCalledWith([1, 2]);
    expect((await store.activeSession('strokes'))!).toMatchObject({ id: before.id, position: 1 });
    load.mockRestore();
  });
});

it('teaches nothing new from a list when the rest of the plan already fills tomorrow', async () => {
  const plenty = { ...DEFAULT_SESSION_SETTINGS, workLimit: 200, newPerSession: 60, newPerDay: { ...DEFAULT_SESSION_SETTINGS.newPerDay, 'character-writing': 100 } };
  const store = await open({ settings: plenty });
  const unseen = () => ['八', '爱', '茶', '书', '水', '狗', '猫', '人', '家', '钱'].filter((char) => !store.state(characterItemId(char)));
  await draw(await write(store, { scope: { kind: 'all' } }));
  expect(unseen().length).toBeGreaterThan(0);
  const chars = listOf(...unseen());
  const plan = store.previewPlan('strokes', scope)!;
  expect(plan.counts).toMatchObject({ tomorrowLoadFull: true, newItems: 0 });
  expect(plan.cards.map((card) => characterOf(card.itemId))).toEqual(chars.flatMap((char) => [char, char, char]));
}, 30_000);

it('keeps free writing free through a backup and a restore', async () => {
  listOf('八', '爱');
  const store = await open({ settings: { ...DEFAULT_SESSION_SETTINGS, newPerDay: { ...DEFAULT_SESSION_SETTINGS.newPerDay, 'character-writing': 0 } } });
  await draw(await write(store));
  expect(store.events()).toHaveLength(6);
  const parsed = parseUserBackup(serializeBackup(await store.exportBackup()));
  if (!parsed.ok || !parsed.value.learning) throw new Error('The backup did not parse');
  const before = store.events();
  factory = new IDBFactory();
  const restored = await open();
  await restored.mergeBackup(parsed.value.learning);
  expect(restored.events()).toEqual(before);
  expect(restored.previewPlan('strokes', scope)!.writing).toEqual({ unwritten: 0, unavailable: 0 });
  for (const char of ['八', '爱']) expect(restored.state(characterItemId(char))).toMatchObject({ state: 'new', eligibleFrom: null });
});

describe('the end of a round', () => {
  const finishOnScreen = async (outline: boolean) => {
    for (let guard = 0; guard < 60; guard++) {
      await stores.at(-1)!.runtime().repo.loadAll();
      if (screen.queryByText('Trazos hechos')) return;
      const next = screen.queryByRole<HTMLButtonElement>('button', { name: /^Continuar/ });
      if (next) { if (!next.disabled) fireEvent.click(next); continue; }
      if (!screen.queryByTestId('canvas')) continue;
      const button = outline ? screen.queryByRole('button', { name: 'Contorno' }) : null;
      if (button) fireEvent.click(button);
      fireEvent.click(screen.getByRole('button', { name: 'draw-0' }));
    }
    await waitFor(() => expect(screen.getByText('Trazos hechos')).toBeTruthy());
  };

  it('says which characters are not downloaded instead of calling the list finished', async () => {
    listOf('八', '爱');
    const source = testLearningStore();
    stores.push(source);
    const store = await open({ resolveContent: (id) => (id === characterItemId('爱') ? null : source.content(id)) });
    renderWithStore(() => <Trazos focus={{ kind: 'group', key: LIST }} onBack={() => {}} />, store);
    await finishOnScreen(false);
    expect(screen.getByText('Falta 1 carácter por descargar.')).toBeTruthy();
    expect(screen.queryByText(/Has escrito todos/)).toBeNull();
    expect(screen.getByText('calcado, de memoria')).toBeTruthy();
  });

  it('tells a character written with the outline from one written from memory', async () => {
    listOf('八');
    renderWithStore(() => <Trazos focus={{ kind: 'group', key: LIST }} onBack={() => {}} />, await open());
    await finishOnScreen(true);
    expect(screen.getByText('calcado, con pista')).toBeTruthy();
  });
});
