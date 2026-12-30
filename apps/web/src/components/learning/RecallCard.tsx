import { Component, JSX, Show } from 'solid-js';
import { liveEvents } from '@jiayou/learning/scheduler';
import { useLearningStore } from '../LearningStoreContext';
import type { Exercise } from '@jiayou/learning/types';
import Pinyin from '../Pinyin';
import { AnswerPanel, AudioPrompt, CardScroll, ContinueButton, FeedbackNote, HanziBlock, HintButton, RatingButtons, TakenHints } from './parts';
import { askedGloss, offeredHint, takenHints } from './present';
import type { LearningSessionActions, LearningSessionView } from './types';

interface RecallCardProps {
  exercise: Exercise;
  view: LearningSessionView;
  actions: LearningSessionActions;
  allowEasy: boolean;
  details?: JSX.Element;
  onCharacter?: (char: string) => void;
}

const EYEBROW = { characters: null, gloss: 'Significado → palabra', audio: 'Escucha' } as const;

/**
 * Free recall rated by the learner: meaning from the characters, the word from its gloss, or the
 * word from its sound. The learner reveals the answer and says how well they remembered it.
 */
const RecallCard: Component<RecallCardProps> = (props) => {
  const store = useLearningStore();
  const firstReview = () => props.exercise.skill === 'meaning' && props.exercise.cue === 'characters' && !props.view.claimedCheck &&
    !liveEvents(store.events()).some(event => event.type === 'scheduled-review' && event.basis === 'due' && event.exercise.skill === 'meaning');
  const open = () => props.view.state === 'presenting';
  const answered = () => props.view.state === 'feedback' || (props.view.state !== 'presenting' && !!props.view.feedback);
  const showAnswer = () => props.view.revealed || answered();
  const hint = () => props.view.claimedCheck ? null : offeredHint(props.exercise);
  const taken = () => takenHints(props.view.actions);
  const hintTaken = () => taken().some((hint) => hint.kind === 'pinyin');
  const cue = () => props.exercise.cue;
  const key = props.view.cardKey;
  // Bien and Fácil have no result step: the controller goes straight to the next card. Olvidada and
  // Difícil stop on the answer and the word's sheet.

  return (
    <>
      <CardScroll showDetails={showAnswer()} details={props.details}>
        <Show when={answered() && props.view.feedback} fallback={
          <Show when={EYEBROW[cue()]}>{(label) => <p class="eyebrow mb-3">{label()}</p>}</Show>
        }>{(feedback) => <FeedbackNote feedback={feedback()} willRepeat={props.view.willRepeat} audioCue={cue() === 'audio'} />}</Show>

        <Show when={cue() === 'gloss' && !showAnswer()}>
          <p class="text-[1.75rem] font-semibold leading-snug text-balance first-letter:uppercase">{askedGloss(props.exercise.prompt)}</p>
          <Show when={props.exercise.context}>{(context) => <p class="mt-1 text-sm text-ink-soft">{context()}</p>}</Show>
        </Show>
        <Show when={cue() === 'audio' && !showAnswer()}>
          <AudioPrompt audio={props.exercise.audio} view={props.view} actions={props.actions} />
        </Show>
        <Show when={(cue() === 'characters' || showAnswer()) && props.exercise.answer}>{(answer) => (
          <HanziBlock characters={answer().characters} compact={showAnswer()} onCharacter={showAnswer() ? props.onCharacter : undefined} />
        )}</Show>
        {/* The reading of a word written like another (还 hái, 还 huán) is part of the question. */}
        <Show when={cue() === 'characters' && !showAnswer() && props.exercise.context}>{(context) => (
          <Pinyin word text={context()} class="mt-2 text-lg font-medium" />
        )}</Show>

        <Show when={showAnswer() && props.exercise.answer} fallback={
          <>
            <TakenHints hints={taken()} />
            <p class="mt-6 text-sm text-ink-soft">{props.exercise.prompt}</p>
            <Show when={firstReview()}>
              <p class="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-ink-soft">Piensa en el significado antes de mirar la respuesta. Si no te acordabas, marca Olvidada para volver a practicarla.</p>
            </Show>
            <Show when={hint() && !hintTaken()}>
              <HintButton hint={hint()!} disabled={!open()} onHint={(value) => props.actions.hint(value)} />
            </Show>
          </>
        }>{(answer) => (
          <>
            <AnswerPanel answer={answer()} audio={props.exercise.audio} speechAvailable={props.view.speechAvailable} />
            <Show when={!answered() && props.view.scheduled && cue() === 'characters' && hintTaken()}>
              <p class="mt-2 text-sm text-balance text-ink-soft">¿Cuánto te costó recordar el significado con el pinyin?</p>
            </Show>
          </>
        )}</Show>

        {/* A word recalled with effort or missed opens its detail; one recalled easily folds it. */}
      </CardScroll>

      <Show when={!answered()} fallback={
        <ContinueButton disabled={props.view.state !== 'feedback'} onContinue={() => props.actions.continue(key)} />
      }>
        <Show when={props.view.revealed} fallback={
          <div class="flex gap-2">
            <Show when={cue() !== 'characters' || !hintTaken()}>
              <button type="button" class="btn-quiet h-14 px-4" disabled={!open()} onClick={() => props.actions.answer({ answer: null })}>No lo sé</button>
            </Show>
            <button type="button" class="btn-ink h-14 flex-1" disabled={!open()} onClick={() => props.actions.reveal()}>Mostrar respuesta</button>
          </div>
        }>
          <RatingButtons allowEasy={props.allowEasy} disabled={!open()} onRate={(rating) => props.actions.selfAssess(rating)} />
        </Show>
      </Show>
    </>
  );
};

export default RecallCard;
