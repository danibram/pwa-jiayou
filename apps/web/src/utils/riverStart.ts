import { characterItemId, wordIdOf, wordItemId } from '@jiayou/learning/items';
import { wordProgress } from '@jiayou/learning/sessions';
import type { SessionState } from '@jiayou/learning/types';
import { catalogLevels, charactersOfLevel } from '../data/catalog';
import { hskListId } from '../data/lists';
import { findWord } from '../data/vocabulary';
import { waters, type Water } from '../data/waters';
import { homeScreen, type HomeTarget } from '../screen';
import type { LearningStore } from '../stores/learningStore';
import { vocabularyStore } from '../stores/vocabularyStore';
import type { HskLevel } from '../types';
import { levelMist } from './mistMap';
import { studyRound, type StudyRound } from './studyRound';
import { practiceIdOf, TOPIC_PREFIX } from './wordSessions';

export const waterOf = (level: number | undefined): Water | undefined => waters.find((water) => water.level === level);

export const BRIEF_WORK_LIMIT = 10;

const levelPracticeId = (level: HskLevel) => `${TOPIC_PREFIX}level-${level}`;

/**
 * What a button of the river opens, for the whole river or for one water. The button says it and the
 * tap opens it from this one value, so they cannot disagree.
 */
export type RiverStart =
  /** Hoy or a round of a level, left earlier today. */
  | { kind: 'halfway'; practiceId?: string; title: string; left: number; round: StudyRound; water?: Water }
  /** `due` counts every review of Hoy, also the ones that do not fit in this session. */
  | { kind: 'today'; round: StudyRound; due: number; comeback: boolean; canShorten: boolean; water?: Water }
  /** `free` counts the cards that schedule no review, and `joins` says the level is not in the plan yet. */
  | { kind: 'round'; practiceId: string; round: StudyRound; free: number; joins: boolean; water: Water }
  | { kind: 'review-all' }
  /** Some words of the plan are not on the device, and there is nothing else to do. */
  | { kind: 'missing' };

const levelsIn = (round: StudyRound) => new Set(round.words.map((word) => word.level));

const halfway = (session: SessionState, store: LearningStore): RiverStart => {
  const round = studyRound(session.queue.slice(session.position), store);
  return { kind: 'halfway', ...practiceIdOf(session), left: wordProgress(session).left, round, water: waterOf(round.words.find((word) => word.level)?.level) };
};

const today = (store: LearningStore): Extract<RiverStart, { kind: 'today' }> | undefined => {
  const plan = store.previewPlan('today');
  if (!plan?.cards.length) return undefined;
  const round = studyRound(plan.cards, store);
  const canShorten = !plan.comeback && plan.cards.filter(card => card.reason !== 'closing').length > BRIEF_WORK_LIMIT;
  return {
    kind: 'today', round, due: Math.max(round.due, store.pendingToday()), comeback: plan.comeback, canShorten,
    water: waterOf(round.words.find((word) => word.level)?.level),
  };
};

const roundOf = (water: Water, store: LearningStore): RiverStart => {
  const { level } = water;
  const lists = vocabularyStore.state.selectedLists;
  const joins = !vocabularyStore.isSelected(hskListId(level));
  const plan = store.previewPlan('topic', { kind: 'topics', topicIds: [`level-${level}`] }, joins ? [...lists, hskListId(level)] : lists);
  return { kind: 'round', practiceId: levelPracticeId(level), round: studyRound(plan?.cards ?? [], store), free: plan?.round?.free ?? 0, joins, water };
};

/** Where the learner goes on: the planned level practised last or, when it has no words left to see, the first one that does. */
const currentLevel = (store: LearningStore): Water | undefined => {
  const open = waters.filter(({ level }) => {
    const { met, total, downloaded } = levelMist(level, store);
    return downloaded && met < total && vocabularyStore.isSelected(hskListId(level));
  });
  const events = store.events();
  for (let i = events.length - 1; i >= 0; i--) {
    const last = findWord(wordIdOf(events[i].itemId) ?? '')?.level;
    if (last) return open.find(({ level }) => level === last) ?? open[0];
  }
  return open[0];
};

/**
 * One thing to do next. A session of one word, a topic or a list left halfway waits where it was
 * opened, because it does not expire and would hide the reviews of Hoy for days.
 */
export const riverStart = (paused: readonly SessionState[], store: LearningStore): RiverStart => {
  const levelRounds = waters.map(({ level }) => levelPracticeId(level));
  const left = paused.find((session) => session.mode === 'today' || levelRounds.includes(practiceIdOf(session).practiceId ?? ''));
  if (left) return halfway(left, store);
  const hoy = today(store);
  if (hoy) return hoy;
  const water = currentLevel(store);
  if (water) return roundOf(water, store);
  return vocabularyStore.missingLevels().length || !vocabularyStore.getSelectedWords().length ? { kind: 'missing' } : { kind: 'review-all' };
};

/**
 * What a water opens. While Hoy has words of a planned level it is Hoy: its reviews come first and the
 * daily pace holds, and a round of the level would teach words that schedule nothing.
 */
export const waterStart = (water: Water, paused: readonly SessionState[], store: LearningStore): RiverStart => {
  const own = paused.find((session) => practiceIdOf(session).practiceId === levelPracticeId(water.level));
  if (own) return halfway(own, store);
  const covers = (start: RiverStart | undefined) => !!start && 'round' in start && levelsIn(start.round).has(water.level);
  if (vocabularyStore.isSelected(hskListId(water.level))) {
    const hoy = paused.find((session) => session.mode === 'today');
    const start = hoy ? halfway(hoy, store) : today(store);
    if (start && covers(start)) return start;
  }
  return roundOf(water, store);
};

/** The words of a level waiting for their review today. */
export const dueIn = (words: readonly { id: string }[], store: LearningStore): number =>
  words.filter((word) => store.isPendingToday(wordItemId(word.id))).length;

export interface WritingStart {
  primary: boolean;
  resume: boolean;
  due: number;
  target: Extract<HomeTarget, { page: 'caracteres' | 'trazos' }>;
}

export function writingStart(wordsDone: boolean, paused: SessionState | undefined, store: LearningStore): WritingStart | undefined {
  const resume = paused?.scope.kind === 'all';
  // The catalogue includes reviews whose level pack has yet to load after a restart.
  const due = catalogLevels.reduce((sum, { level }) => sum +
    charactersOfLevel(level).filter(char => store.isPendingToday(characterItemId(char))).length, 0);
  if (!due && !resume) return;
  return {
    primary: wordsDone,
    resume,
    due,
    // Keep the list chooser available when a group round is already in progress.
    target: paused?.scope.kind === 'topics' ? { page: 'caracteres' } : { page: 'trazos', focus: { kind: 'level' }, from: homeScreen },
  };
}
