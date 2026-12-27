import { catalogLevels, charactersOfLevel } from '../data/catalog';
import { characterItemId, itemKind } from '@jiayou/learning/items';
import { memoryStep, type ItemStatus } from '@jiayou/learning/progress';
import { liveEvents } from '@jiayou/learning/scheduler';
import { STUDY_RULES, type ItemId } from '@jiayou/learning/types';
import type { LearningStore } from '../stores/learningStore';

// Load the levels needed for reviews and enough unseen characters for the next round.
export function writingLevels(store: LearningStore) {
  let needed: number = STUDY_RULES.writingRound;
  return catalogLevels.filter(({ level }) => {
    const chars = charactersOfLevel(level);
    const unseen = chars.filter(char => !store.met(characterItemId(char))).length;
    const include = unseen < chars.length || needed > 0;
    needed -= unseen;
    return include;
  }).map(row => row.level);
}

/** How the learner writes a character. `firm` holds a week or more without a review. */
export type WritingState = 'firm' | 'learning' | 'weak' | 'new';

export const writingState = (char: string, store: LearningStore): WritingState => {
  const itemId = characterItemId(char);
  return writingStateOf(itemId, store.status(itemId), store);
};

function writingStateOf(itemId: ItemId, status: ItemStatus, store: LearningStore): WritingState {
  if (status === 'weak') return 'weak';
  if (status === 'new') return store.met(itemId) ? 'learning' : 'new';
  const step = memoryStep(status, store.state(itemId), false);
  return step === 'firm' || step === 'mastered' ? 'firm' : 'learning';
}

/** The characters written right from memory in a review, the only card without a guide that rates them. */
export const writtenFromMemory = (store: LearningStore, exceptSession?: string): Set<ItemId> =>
  new Set(liveEvents(store.events())
    .filter(event => event.type === 'scheduled-review' && event.sessionId !== exceptSession && itemKind(event.itemId) === 'character-writing' && event.evaluation.outcome === 'correct'
      && !event.actions.some(action => action.type === 'hint'))
    .map(event => event.itemId));

function listeningProgress(store: LearningStore) {
  const solo = new Set<string>();
  const inWord = new Map<string, string>();
  for (const event of liveEvents(store.events())) {
    if (event.type !== 'practice' || event.exercise.cue !== 'audio') continue;
    if (!event.evidence.some(e => e.skill === 'listening' && !e.assisted && e.evaluation.outcome === 'correct')) continue;
    const word = event.exercise.answer?.characters ?? event.exercise.audio?.hanzi;
    if (!word) continue;
    if ([...word].length === 1) solo.add(word);
    else for (const char of word) inWord.set(char, word);
  }
  return { solo, inWord };
}

export function characterSkills(store: LearningStore, characters: readonly string[]) {
  const listening = listeningProgress(store);
  const written = writtenFromMemory(store);
  return new Map(characters.map(char => {
    const id = characterItemId(char);
    const heard = listening.solo.has(char);
    const word = listening.inWord.get(char);
    const memory = written.has(id);
    const status = store.status(id);
    const state = writingStateOf(id, status, store);
    const mastered = status === 'mastered';
    const hearing = heard ? 'Lo reconociste de oído' : word ? `Reconociste ${word} de oído` : 'Sin aciertos de oído';
    return [char, { state, heard, hearing, ear: heard && !memory, memory, mastered, weak: state === 'weak' }];
  }));
}
