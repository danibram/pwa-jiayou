import { afterEach, expect, it } from 'vitest';
import { DEFAULT_SCHEDULER_CONFIG } from '@jiayou/learning/scheduler';
import type { ItemId, Rating } from '@jiayou/learning/types';
import type { LearningSession } from '../../../src/stores/learningSessionStore';
import { advanceTo, answerCard, DAY, environment, finish, type Env } from './fixtures';

let env: Env;
afterEach(() => env?.closeAll());

const rate = async (session: LearningSession, rating: Rating, assisted = true) => {
  const id = session.card()!.itemId;
  if (assisted) session.actions.hint({ kind: 'pinyin', revealsAnswer: false });
  session.actions.reveal();
  session.actions.selfAssess(rating);
  await session.idle();
  if (session.view.state === 'feedback') session.actions.continue();
  return id;
};

it('uses the self-rating after pinyin to schedule reviews and restores the dates and practice from backup', async () => {
  env = environment();
  const store = env.store();
  await finish(await env.session(store, { mode: 'today' }));
  env.clock.advance(DAY);
  const session = await env.session(store, { mode: 'review-all' });
  const hard = await rate(session, 'hard');
  const good = await rate(session, 'good');
  const easy = await rate(session, 'easy');
  const clean = await rate(session, 'good', false);
  const ids = [hard, good, easy, clean];
  const backup = await store.exportBackup();
  const states = ids.map(id => {
    const state = store.state(id);
    if (!state || state.state === 'new') throw new Error('Missing review for ' + id);
    return state;
  });
  expect(states.map(state => backup.configs.find(c => c.id === state.configId)?.config.desiredRetention))
    .toEqual([0.92, 0.91, 0.90, 0.90]);
  for (let i = 1; i < states.length; i++) expect(states[i].dueAt).toBeGreaterThan(states[i - 1].dueAt);

  const other = environment();
  try {
    other.clock.set(env.clock.now() + 1000);
    let next = 0;
    const restored = other.store({ speechAvailable: () => false, deviceId: () => 'device-b', newId: () => 'imported-' + ++next });
    await restored.init();
    await restored.mergeBackup(backup);
    expect(ids.map(id => restored.state(id))).toEqual(states);
    const practice = (itemId: ItemId) => other.session(restored, { mode: 'word', scope: { kind: 'item', itemId }, resume: false });
    for (const id of [good, easy]) expect((await practice(id)).view.selection).toMatchObject({ prompt: 'meaning' });
    const recognize = await practice(hard);
    expect(recognize.view.selection).toMatchObject({ prompt: 'recognize' });
    await answerCard(recognize);
    expect(restored.history(hard).at(-1)?.event).toMatchObject({ type: 'practice', evaluation: { outcome: 'correct' } });
    const recall = await practice(hard);
    expect(recall.view.selection).toMatchObject({ prompt: 'meaning' });
    await answerCard(recall);
    expect((await practice(hard)).view.selection).not.toMatchObject({ prompt: 'meaning' });
    expect(restored.state(hard)).toEqual(states[0]);
  } finally {
    other.closeAll();
  }
});

it('keeps Again after a miss with pinyin and offers meanings on the retry', async () => {
  env = environment();
  const store = env.store();
  await finish(await env.session(store, { mode: 'today' }));
  env.clock.advance(DAY);
  const session = await env.session(store, { mode: 'today' });
  const id = await rate(session, 'again');
  expect(store.history(id).at(-1)?.event).toMatchObject({ type: 'scheduled-review', rating: 'again' });
  await advanceTo(session, s => s.card()?.itemId === id);
  expect(session.card()).toMatchObject({ reason: 'requeue', intent: 'practice' });
  expect(session.view.selection).toMatchObject({ prompt: 'recognize' });
});

it('updates a queued closing and adjusts a fixed retention target', async () => {
  env = environment();
  const store = env.store({ config: { ...DEFAULT_SCHEDULER_CONFIG, desiredRetention: 0.91 } });
  await finish(await env.session(store, { mode: 'today' }));
  env.clock.advance(DAY);
  await finish(await env.session(store, { mode: 'today' }));
  env.clock.advance(5 * DAY);
  const session = await env.session(store, { mode: 'today' });
  const queue = (await store.activeSession('today'))!.queue;
  const closing = queue.find(card => card.reason === 'closing')!;
  expect(closing.exercise?.format).toBe('multiple-choice');
  await advanceTo(session, s => s.card()?.itemId === closing.itemId);
  const before = store.state(closing.itemId);
  await rate(session, 'good');
  const backup = await store.exportBackup();
  const configId = store.state(closing.itemId)?.configId;
  expect(backup.configs.find(c => c.id === configId)?.config.desiredRetention).toBe(0.92);
  const updated = (await store.activeSession('today'))!.queue.find(card => card.reason === 'closing');
  expect(updated?.exercise).toMatchObject({ format: 'free-recall', cue: 'characters' });
  session.actions.undoLast();
  await session.idle();
  expect(store.state(closing.itemId)).toEqual(before);
  expect((await store.activeSession('today'))!.queue.find(card => card.reason === 'closing')).toEqual(closing);
});

it('repeats a hard assisted meaning as practice and leaves room for a missed review', async () => {
  env = environment();
  const store = env.store();
  await finish(await env.session(store, { mode: 'today' }));
  env.clock.advance(DAY);
  const session = await env.session(store, { mode: 'today' });
  const id = session.card()!.itemId;
  session.actions.hint({ kind: 'pinyin', revealsAnswer: false });
  session.actions.reveal();
  session.actions.selfAssess('hard');
  await session.idle();
  const graded = store.state(id);
  expect(session.view.willRepeat).toBe(true);
  session.actions.continue();
  await answerCard(session, 'wrong');
  const queue = (await store.activeSession('today'))!.queue;
  expect(queue.filter(card => card.reason === 'requeue')).toHaveLength(1);
  expect(queue.filter(card => card.reason === 'pinyin-recall')).toHaveLength(1);
  await advanceTo(session, s => s.card()?.itemId === id);
  expect(session.card()).toMatchObject({ intent: 'practice', reason: 'pinyin-recall' });
  expect(session.view.selection).toMatchObject({ prompt: 'recognize', exercise: { cue: 'characters', format: 'multiple-choice' } });
  expect(session.view.actions).toEqual([]);
  env.clock.advance(15 * 60_000);
  await answerCard(session, 'wrong');
  expect(store.history(id).at(-1)?.event.type).toBe('practice');
  expect(store.state(id)).toEqual(graded);
  expect(session.view.willRepeat).toBe(false);
});

it('keeps the hint as a draft across reload and waits for the self-rating', async () => {
  env = environment();
  const first = env.store();
  await finish(await env.session(first, { mode: 'today' }));
  env.clock.advance(DAY);
  const session = await env.session(first, { mode: 'today' });
  const id = session.card()!.itemId;
  const before = first.state(id);
  const count = first.events().length;
  session.actions.hint({ kind: 'pinyin', revealsAnswer: false });
  await session.idle();
  first.close();

  const store = env.store();
  const resumed = await env.session(store, { mode: 'today', resume: true });
  expect(resumed.view.actions.map(a => a.type)).toEqual(['hint']);
  resumed.actions.answer({ answer: null });
  resumed.actions.reveal();
  await resumed.idle();
  expect(resumed.view.actions.map(a => a.type)).toEqual(['hint', 'reveal']);
  expect(store.state(id)).toEqual(before);
  expect(store.events()).toHaveLength(count);
  resumed.actions.selfAssess('good');
  await resumed.idle();
  const graded = store.state(id);
  expect(graded?.configId).not.toEqual(before?.configId);
  store.close();

  const reopened = env.store();
  await reopened.init();
  expect(reopened.state(id)).toEqual(graded);
  expect(reopened.runtime().repo.rebuild(reopened.events(), id)).toEqual(graded);
  env.clock.advance(DAY);
  const next = await env.session(reopened, { mode: 'word', scope: { kind: 'item', itemId: id } });
  await rate(next, 'good', false);
  expect(reopened.state(id)?.configId).toBe(reopened.runtime().scheduler.configId);
});
