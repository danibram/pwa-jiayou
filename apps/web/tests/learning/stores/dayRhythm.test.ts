import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SESSION_SETTINGS } from '@jiayou/learning/sessions';
import { answerCard, DAY, environment, finish, itemOf, POOL_WORDS, type Env } from './fixtures';

let env: Env;
afterEach(() => env?.closeAll());

describe('the rhythm of the first days and of a return', () => {
  it('starts Hoy with five words and grows with practice days, in the plan and in the budget alike', async () => {
    env = environment();
    const store = env.store({ settings: () => ({ ...DEFAULT_SESSION_SETTINGS, growPace: true }) });
    await store.init();
    expect(store.newBudget()).toEqual({ cap: 5, taught: 0, left: 5 });
    expect(store.previewPlan('today')!.counts.newItems).toBe(5);
    await finish(await env.session(store, { mode: 'today' }));
    expect(store.newBudget()).toEqual({ cap: 5, taught: 5, left: 0 });
    env.clock.advance(2 * DAY);
    expect(store.newBudget().cap).toBe(5);
    await finish(await env.session(store, { mode: 'today' }));
    env.clock.advance(DAY);
    expect(store.newBudget().cap).toBe(6);
  });

  it('plans Hoy again when it was left on another day, and keeps its answers', async () => {
    env = environment();
    const store = env.store();
    await finish(await env.session(store, { mode: 'today' }));
    env.clock.advance(DAY);
    const left = await env.session(store, { mode: 'today' });
    await answerCard(left);
    const answered = store.events().length;
    expect(await store.activeSessions()).toHaveLength(1);

    env.clock.advance(20 * DAY);
    expect(await store.activeSessions()).toEqual([]);
    const back = await env.session(store, { mode: 'today' });
    expect(back.sessionId()).not.toBe(left.sessionId());
    expect(store.events()).toHaveLength(answered);
    const queue = (await store.activeSession('today'))!.queue;
    expect(queue.map((card) => card.itemId)).toEqual(store.previewPlan('today')!.cards.map((card) => card.itemId));
    expect(queue.some((card) => card.reason === 'closing')).toBe(false);
  });

  it('flags the first day back after more than a week and moves words up a step', async () => {
    env = environment();
    const store = env.store();
    await finish(await env.session(store, { mode: 'today' }));
    env.clock.advance(DAY);
    const second = await env.session(store, { mode: 'today' });
    await finish(second);
    expect(store.stepsUp(second.sessionId()!)).toContainEqual({ itemId: itemOf(POOL_WORDS[0]), to: 'recalled' });
    expect(store.recalledItems().has(itemOf(POOL_WORDS[0]))).toBe(true);
    env.clock.advance(7 * DAY);
    expect(store.previewPlan('today')!.comeback).toBe(false);
    env.clock.advance(DAY);
    expect(store.previewPlan('today')).toMatchObject({ comeback: true, counts: { newItems: 0 } });
  });
});
