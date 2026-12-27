import { describe, expect, it, vi } from 'vitest';
import { createRoot } from 'solid-js';
import { at, review, voided } from '@jiayou/learning/testing/scheduler';
import { characterItemId } from '@jiayou/learning/items';
import { takeGrowth } from '../src/components/garden/treeGrowth';
import { waters } from '../src/data/waters';
import { writtenFromMemory } from '../src/utils/characterProgress';
import { createGardenSummary, treeProgress, nextChange, writingMilestone } from '../src/utils/garden';
import { testLearningStore } from './fixtures/learningStore';

const mist = { met: 0, recalled: 0, total: 158, downloaded: true };
const grow = (written: number, recalled = 0) =>
  treeProgress(waters[0], written, { ...mist, recalled, met: recalled });

describe('garden', () => {
  it('starts under the mist, opens on exposure and grows on writing', () => {
    expect(grow(0).stage).toBeNull();
    expect(treeProgress(waters[0], 0, { ...mist, met: 1 })).toMatchObject({
      label: 'Semilla',
      flowers: 0,
    });
    expect(grow(1).label).toBe('Brote');
    expect(grow(5).label).toBe('Primeras agujas');
    expect(grow(12).label).toBe('Primeras ramas');
    expect(grow(22).needles).toBe(1);
    expect(nextChange(grow(34))).toContain('árbol joven');
    expect(grow(35)).toMatchObject({ label: 'Árbol joven', needles: 0 });
    expect(treeProgress(waters[5], 35, mist).label).toBe('Primeras ramas');
  });

  it('uses the size of each list and gives each completed tree its own seal', () => {
    for (const water of waters) {
      const { total } = treeProgress(water, 0, mist);
      expect(treeProgress(water, total - 1, mist).stage).toBe(6);
      expect(treeProgress(water, total, mist)).toMatchObject({
        label: 'Árbol milenario',
        water,
        next: 0,
      });
    }
  });

  it('keeps the flowers when the tree grows', () => {
    for (const n of [0, 1, 35, 174]) {
      expect([0, 1, 47, 48, 94, 95, 157, 158].map((r) => grow(n, r).flowers)).toEqual([
        0, 1, 1, 2, 2, 3, 3, 4,
      ]);
    }
  });

  it('reveals only new stages, once per level and learner, even across views', () => {
    const store = testLearningStore();
    const other = testLearningStore();
    const seed = grow(0, 1);
    expect(takeGrowth(store, grow(0))).toBeUndefined();
    expect(takeGrowth(store, seed)?.before?.stage).toBeNull();
    expect(takeGrowth(store, grow(0, 48))).toEqual({ before: undefined, blooms: 1 });
    expect(takeGrowth(store, treeProgress(waters[1], 12, mist))).toBeUndefined();
    expect(takeGrowth(store, grow(1))?.before).toMatchObject({ stage: 0, flowers: 2 });
    expect(takeGrowth(store, grow(1))).toBeUndefined();
    expect(takeGrowth(store, grow(4))).toBeUndefined();
    expect(takeGrowth(store, grow(12))?.before).toMatchObject({ stage: 1, written: 4 });
    expect(takeGrowth(store, grow(5))).toBeUndefined();
    expect(takeGrowth(other, grow(174))).toBeUndefined();
    store.close();
    other.close();
  });

  it('opens only newly earned flowers and can pair them with a stage change', () => {
    const store = testLearningStore();
    expect(takeGrowth(store, grow(12, 1))).toBeUndefined();
    expect(takeGrowth(store, grow(12, 47))).toBeUndefined();
    expect(takeGrowth(store, grow(12, 48))).toEqual({ before: undefined, blooms: 1 });
    expect(takeGrowth(store, grow(12, 48))).toBeUndefined();
    expect(takeGrowth(store, grow(35, 158))).toMatchObject({
      before: { stage: 3, flowers: 2 },
      blooms: 2,
    });
    expect(takeGrowth(store, grow(35, 158))).toBeUndefined();
    expect(takeGrowth(store, grow(35, 1))).toBeUndefined();
    store.close();
  });

  it('does not reopen flowers when the word pack arrives after the tree', () => {
    const store = testLearningStore();
    takeGrowth(store, treeProgress(waters[0], 35, { ...mist, downloaded: false }));
    expect(takeGrowth(store, grow(35, 95))).toBeUndefined();
    expect(takeGrowth(store, grow(35, 158))?.blooms).toBe(1);
    store.close();
  });

  it('does not animate existing seeds when a word pack finishes loading', () => {
    const store = testLearningStore();
    takeGrowth(store, treeProgress(waters[0], 0, { ...mist, downloaded: false }));
    expect(takeGrowth(store, grow(0, 1))).toBeUndefined();
    expect(takeGrowth(store, grow(1))?.before?.stage).toBe(0);
    store.close();
  });

  it('counts unique characters outside HSK without growing a level tree', () => {
    const store = testLearningStore();
    const correct = (char: string, id: string) =>
      review({
        id,
        itemId: characterItemId(char),
        rating: 'good',
        occurredAt: at(1),
        configId: 'scheduler-config:sha256:test',
      });
    const assisted = correct('氯', 'hint');
    if (assisted.type !== 'scheduled-review') throw new Error();
    vi.spyOn(store, 'events').mockReturnValue([
      correct('一', 'hsk'),
      correct('氢', 'outside'),
      correct('氢', 'repeat'),
      correct('龘', 'unknown'),
      {
        ...assisted,
        actions: [{ type: 'hint', at: at(1), hint: { kind: 'other', revealsAnswer: true } }],
      },
    ]);
    createRoot((dispose) => {
      const garden = createGardenSummary(store);
      expect(garden.writing()).toMatchObject({ written: 2, outsideHsk: 1 });
      expect(garden.trees().map((tree) => tree.written)).toEqual([1, 0, 0, 0, 0, 0]);
      dispose();
    });
    store.close();
  });

  it('ignores hints, duplicates, failed attempts and undone reviews', () => {
    const store = testLearningStore();
    const correct = (char: string, id: string) =>
      review({
        id,
        itemId: characterItemId(char),
        rating: 'good',
        occurredAt: at(1),
        configId: 'scheduler-config:sha256:test',
      });
    const assisted = correct('三', 'hint');
    if (assisted.type !== 'scheduled-review') throw new Error();
    vi.spyOn(store, 'events').mockReturnValue([
      correct('一', 'first'),
      correct('一', 'again'),
      correct('二', 'second'),
      voided({
        id: 'undo',
        targetEventId: 'second',
        itemId: characterItemId('二'),
        occurredAt: at(2),
      }),
      {
        ...assisted,
        actions: [{ type: 'hint', at: at(1), hint: { kind: 'other', revealsAnswer: true } }],
      },
      review({
        id: 'miss',
        itemId: characterItemId('四'),
        rating: 'again',
        occurredAt: at(1),
        configId: 'scheduler-config:sha256:test',
      }),
    ]);
    expect(writtenFromMemory(store)).toEqual(new Set([characterItemId('一')]));
    createRoot((dispose) => {
      expect(createGardenSummary(store).writing()).toMatchObject({ written: 1, outsideHsk: 0 });
      dispose();
    });
    expect(writingMilestone(store, 'session-1')).toMatchObject({ label: 'Brote', written: 1 });
    expect(writingMilestone(store, 'repeat')).toBeUndefined();
    store.close();
  });
});
