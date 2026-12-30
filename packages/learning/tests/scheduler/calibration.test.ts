import { beforeAll, describe, expect, it } from 'vitest';
import {
  createScheduler,
  DEFAULT_SCHEDULER_CONFIG,
  pinyinRetention,
  type Scheduler,
} from '../../src/scheduler/index.ts';
import { at, WORD } from './fixtures.ts';

let base: Scheduler;
beforeAll(async () => { base = await createScheduler(DEFAULT_SCHEDULER_CONFIG); });

describe('pinyin-assisted recall', () => {
  it('raises the personal retention target according to the original rating', () => {
    expect(pinyinRetention(0.92, 'hard')).toBe(0.94);
    expect(pinyinRetention(0.86, 'good')).toBe(0.87);
    expect(pinyinRetention(0.875, 'easy')).toBe(0.875);
    expect(pinyinRetention(0.995, 'hard')).toBe(0.995);
    expect(pinyinRetention(0.98, 'hard')).toBeLessThan(1);
  });

  it('schedules a harder assisted recall sooner and an unaided Good later', async () => {
    const targets = (['hard', 'good', 'easy'] as const).map(rating => pinyinRetention(base.config.desiredRetention, rating));
    const models = await Promise.all(targets.map(desiredRetention => createScheduler({ ...base.config, desiredRetention })));
    const fresh = base.newState(WORD);
    const reviewed = base.apply(fresh, 'good', at(0));
    for (const state of [fresh, reviewed]) {
      const [hard, good, easy] = models.map(model => model.apply(state, 'hard', at(5)).dueAt);
      expect(hard).toBeLessThan(good);
      expect(good).toBeLessThan(easy);
      expect(easy).toBeLessThan(base.apply(state, 'good', at(5)).dueAt);
    }
  });
});
