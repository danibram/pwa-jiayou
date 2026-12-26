import { createMemo } from 'solid-js';
import type { ItemId } from '@jiayou/learning/types';
import { characterOf } from '@jiayou/learning/items';
import { catalogLevel, characterLevel } from '../data/catalog';
import { waters, type Water } from '../data/waters';
import type { LearningStore } from '../stores/learningStore';
import { writtenFromMemory } from './characterProgress';
import { levelMist, loadRecalledLevels, type LevelMist } from './mistMap';

const stages = [
  'Semilla',
  'Brote',
  'Primeras agujas',
  'Primeras ramas',
  'Árbol joven',
  'Copa abierta',
  'Árbol maduro',
  'Árbol milenario',
];
export const firstBranches = 12;
const changes = [
  'brotará la semilla',
  'saldrán las primeras agujas',
  'crecerán las primeras ramas',
  'tendrás un árbol joven',
  'se abrirá la copa',
  'tu árbol madurará',
  'tu árbol será milenario',
];

export function treeProgress(water: Water, written: number, mist: LevelMist) {
  const total = catalogLevel(water.level).count;
  const steps = [
    0,
    1,
    5,
    firstBranches,
    ...[20, 40, 70, 100].map((p) => Math.ceil((total * p) / 100)),
  ];
  const index = steps.filter((min) => min <= written).length - 1;
  const stage = written || mist.met ? index : null;
  const within = written - steps[index];
  const left = (steps[index + 1] ?? total) - written;
  const flowerSteps = [1, ...[30, 60, 100].map((p) => Math.ceil((mist.total * p) / 100))];
  const flowers = flowerSteps.filter((min) => min <= mist.recalled).length;
  return {
    water,
    mist,
    written,
    total,
    flowers,
    stage,
    label: stage === null ? 'Por descubrir' : stages[index],
    nextFlower: flowers < flowerSteps.length ? flowerSteps[flowers] - mist.recalled : 0,
    needles: Math.floor(within / 10),
    growth: left ? within / (left + within) : 1,
    next: left,
    nextNeedles: 10 - (within % 10),
  };
}

export type Tree = ReturnType<typeof treeProgress>;

export function nextChange(tree: Tree) {
  if (tree.stage === null)
    return 'Mira la primera palabra de este nivel para descubrir la semilla.';
  if (!tree.stage) return 'Escribe un carácter de memoria para que brote la semilla.';
  if (!tree.next) return 'Has escrito de memoria todos los caracteres de este nivel.';
  const n = Math.min(tree.next, tree.nextNeedles);
  const change = n === tree.next ? changes[tree.stage] : 'brotarán agujas doradas';
  return `Con ${n === 1 ? 'un carácter más' : n + ' caracteres más'}, ${change}.`;
}

function countByLevel(items: Set<ItemId>) {
  const counts = waters.map(() => 0);
  for (const id of items) {
    const level = characterLevel(characterOf(id) ?? '');
    if (level) counts[level - 1]++;
  }
  return counts;
}

export function writingMilestone(store: LearningStore, sessionId: string) {
  const before = countByLevel(writtenFromMemory(store, sessionId));
  const now = countByLevel(writtenFromMemory(store));
  for (const [i, water] of waters.entries()) {
    if (now[i] <= before[i]) continue;
    const mist = levelMist(water.level, store);
    const tree = treeProgress(water, now[i], mist);
    if (tree.stage !== treeProgress(water, before[i], mist).stage) return tree;
  }
}

export function createGarden(store: LearningStore) {
  loadRecalledLevels(store);
  const written = createMemo(() => countByLevel(writtenFromMemory(store)));
  return createMemo(() =>
    waters.map((water, i) => treeProgress(water, written()[i], levelMist(water.level, store)))
  );
}
