import { claimCheckOf, readAttempt } from '../evaluation/rules.ts';
import { PINYIN_ASSISTANCE } from '../evaluation/version.ts';
import type { LearningEvent } from '../types.ts';
import type { ExerciseContext } from './types.ts';

type Answered = Extract<LearningEvent, { type: 'practice' | 'scheduled-review' }>;
type PracticeEvent =
  | Pick<Answered, 'type' | 'itemId' | 'exercise' | 'actions' | 'evaluation' | 'evaluatorVersion'>
  | Pick<Exclude<LearningEvent, Answered>, 'type'>;

/** Read one word's live events in replay order. Recognizing the meaning leads to recall without options. */
export function pinyinPractice(ordered: readonly PracticeEvent[]): ExerciseContext['pinyinPractice'] {
  let next: ExerciseContext['pinyinPractice'];
  for (const event of ordered) {
    if (event.type !== 'practice' && event.type !== 'scheduled-review') continue;
    const requested = event.actions.some(action => action.type === 'hint' && action.hint.kind === 'pinyin');
    if (!requested && !next) continue;
    if (requested && !PINYIN_ASSISTANCE.includes(event.evaluatorVersion)) continue;
    const task = claimCheckOf(event.itemId, event.exercise);
    if (!task) continue;
    const { assistance, firstSelfAssessment } = readAttempt(event.exercise, event.actions, event.evaluatorVersion);
    if (assistance === 'revealing') continue;
    const correct = event.evaluation.outcome === 'correct';
    if (assistance === 'pinyin') {
      const rating = firstSelfAssessment?.rating;
      next = correct && task === 'meaning' && (rating === 'good' || rating === 'easy') ? 'meaning' : 'recognize';
    } else if (next) {
      next = !correct ? 'recognize' : task === 'recognition' ? 'meaning' : undefined;
    }
  }
  return next;
}
