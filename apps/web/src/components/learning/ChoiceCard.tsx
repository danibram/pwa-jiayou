import { Component, For, JSX, Show } from 'solid-js';
import type { Exercise } from '@jiayou/learning/types';
import Pinyin from '../Pinyin';
import Icon from '../Icon';
import { AnswerPanel, AudioPrompt, CardScroll, ContinueButton, FeedbackNote, HanziBlock, HintButton, TakenHints } from './parts';
import { askedGloss, correctOptionId, offeredHint, takenHints, wrongOptionIds } from './present';
import type { LearningSessionActions, LearningSessionView } from './types';

interface ChoiceCardProps {
  exercise: Exercise;
  view: LearningSessionView;
  actions: LearningSessionActions;
  details?: JSX.Element;
  onCharacter?: (char: string) => void;
}

const EYEBROW = { characters: 'Palabra → significado', gloss: 'Significado → palabra', audio: 'Escucha' } as const;

/**
 * Options graded by the controller: the word for a gloss, the word heard, or the meaning of the
 * characters. Every tap is reported as an answer, wrong ones included; which tiles are wrong comes
 * back in the view's actions.
 */
const ChoiceCard: Component<ChoiceCardProps> = (props) => {
  const open = () => props.view.state === 'presenting';
  /** A right first pick: the options stay, the right one green, until the controller moves on. */
  const flashing = () => props.view.state === 'feedback' && props.view.after === 'flash';
  const answered = () => !flashing() && (props.view.state === 'feedback' || (props.view.state !== 'presenting' && !!props.view.feedback));
  const showAnswer = () => props.view.revealed || answered();
  const wrong = () => wrongOptionIds(props.view.actions);
  const found = () => correctOptionId(props.view.actions);
  const cue = () => props.exercise.cue;
  /** Recognition lists meanings; the other two list words. */
  const meaningTiles = () => cue() === 'characters';
  const hint = () => props.view.claimedCheck ? null : offeredHint(props.exercise);
  const taken = () => takenHints(props.view.actions);
  const key = props.view.cardKey;
  const unknown = () => props.view.actions.some((action) => action.type === 'answer' && action.selectedOptionId === null);
  const optionText = (id: string) => props.exercise.options.find((option) => option.id === id)?.text ?? '';

  /** After a wrong tile the mix-up is the lesson: what was tapped, and what the answer is. */
  const mixUp = () => {
    const [first] = wrong();
    const answer = props.exercise.answer;
    if (!answer) return undefined;
    if (first && found()) return <>¡Ahora sí! <span lang="zh-CN">{answer.characters}</span> significa «{answer.meaning}».</>;
    if (taken().length && props.view.feedback?.outcome === 'correct' && props.view.feedback.recorded === 'practice') {
      return 'Has acertado con una pista.';
    }
    if (!first) return undefined;
    const right = meaningTiles() ? answer.meaning : answer.characters;
    return (
      <>
        Has elegido{' '}
        <Show when={meaningTiles()} fallback={<span class="font-hanzi text-base" lang="zh-CN">{optionText(first)}</span>}>
          «{optionText(first).toLowerCase()}»
        </Show>
        . Era{' '}
        <Show when={meaningTiles()} fallback={<span class="font-hanzi text-base" lang="zh-CN">{right}</span>}>
          «{right.toLowerCase()}»
        </Show>
        .
      </>
    );
  };

  const tileState = (id: string) => ({
    wrong: wrong().includes(id),
    right: found() === id,
  });

  return (
    <>
      <CardScroll showDetails={showAnswer()} details={props.details}>
        {/* Once answered, the result leads: what happened comes before the word. */}
        <Show when={answered() && props.view.feedback} fallback={<p class="eyebrow mb-3">{props.view.claimedCheck ? 'Compruébalo' : EYEBROW[cue()]}</p>}>{(feedback) => (
          <FeedbackNote feedback={feedback()} audioCue={cue() === 'audio'} mixUp={mixUp()} corrected={!!found()} willRepeat={props.view.willRepeat} unknown={unknown()} />
        )}</Show>

        <Show when={cue() === 'gloss' && !showAnswer()}>
          <p class="text-[1.75rem] font-semibold leading-snug text-balance first-letter:uppercase">{askedGloss(props.exercise.prompt)}</p>
        </Show>
        <Show when={cue() === 'audio' && !showAnswer()}>
          <AudioPrompt audio={props.exercise.audio} view={props.view} actions={props.actions} />
        </Show>
        <Show when={(cue() === 'characters' || showAnswer()) && props.exercise.answer}>{(answer) => (
          <HanziBlock characters={answer().characters} compact={showAnswer()} onCharacter={showAnswer() ? props.onCharacter : undefined} />
        )}</Show>
        <Show when={cue() === 'characters' && !showAnswer() && props.exercise.context}>{(context) => (
          <Pinyin word text={context()} class="mt-2 text-lg font-medium" />
        )}</Show>

        <Show when={!showAnswer()} fallback={
          <Show when={props.exercise.answer}>{(answer) => (
            <AnswerPanel answer={answer()} audio={props.exercise.audio} speechAvailable={props.view.speechAvailable} />
          )}</Show>
        }>
          <TakenHints hints={taken()} />
          {/* The hint sits beside the question, so the options keep the room on a short screen. */}
          <div class="mt-2 flex min-h-11 items-center justify-center gap-1">
            <Show when={open() && wrong().length > 0} fallback={<p class="text-sm text-ink-soft">{cue() === 'gloss' ? 'Elige la palabra' : props.exercise.prompt}</p>}>
              <p role="status" class="text-sm text-seal">{meaningTiles() ? 'Ese no.' : 'Esa no.'} Prueba otra vez.</p>
            </Show>
            <Show when={hint() && !taken().some((taken) => taken.kind === 'pinyin')}>
              <HintButton hint={hint()!} disabled={!open()} onHint={(value) => props.actions.hint(value)} class="-my-1 px-2.5 text-ink-soft" />
            </Show>
          </div>
          <div
            class="mt-2 grid w-full max-w-[20rem]"
            classList={{ 'grid-cols-1 gap-2 [@media(max-height:700px)]:grid-cols-2': meaningTiles(), 'grid-cols-2 gap-2.5': !meaningTiles() }}
            role="group"
            aria-label={meaningTiles() ? 'Elige el significado' : 'Elige la palabra'}
          >
            <For each={props.exercise.options}>{(option) => (
              <button
                type="button"
                class="tile relative flex items-center px-2 transition active:scale-[0.97]"
                classList={{
                  'last:col-span-2': !meaningTiles() && props.exercise.options.length === 3,
                  '[@media(max-height:700px)]:last:col-span-2': meaningTiles() && props.exercise.options.length === 3,
                  'min-h-12 justify-between gap-3 px-4 text-left [@media(max-height:700px)]:px-3': meaningTiles(),
                  'min-h-[4.5rem] flex-col justify-center': !meaningTiles(),
                  'border-seal/60 bg-seal-soft': tileState(option.id).wrong,
                  'study-hit border-jade bg-jade/20 text-jade': tileState(option.id).right,
                }}
                disabled={!open() || tileState(option.id).wrong}
                aria-label={tileState(option.id).wrong ? `${option.text}, incorrecta` : option.text}
                onClick={() => props.actions.answer({ optionId: option.id })}
              >
                <Show when={meaningTiles()} fallback={
                  <span class="font-hanzi text-[1.75rem] leading-none" classList={{ 'text-ink-faint': tileState(option.id).wrong }} lang="zh-CN">{option.text}</span>
                }>
                  <span class="text-base font-medium first-letter:uppercase" classList={{ 'text-ink-faint': tileState(option.id).wrong }}>{option.text}</span>
                </Show>
                <Show when={tileState(option.id).right || tileState(option.id).wrong}>
                  <Icon name={tileState(option.id).right ? 'check' : 'close'} size={17}
                    class={`shrink-0 ${meaningTiles() ? '' : 'absolute top-2 right-2'} ${tileState(option.id).right ? 'text-jade' : 'text-seal'}`} />
                </Show>
              </button>
            )}</For>
          </div>
        </Show>
      </CardScroll>

      <Show when={!answered() && !flashing()} fallback={
        <ContinueButton flash={flashing()} disabled={props.view.state !== 'feedback'} onContinue={() => props.actions.continue(key)} />
      }>
        <button
          type="button"
          class="btn-quiet h-14 w-full"
          disabled={!open()}
          onClick={() => props.actions.answer({ answer: null, optionId: null })}
        >No lo sé</button>
      </Show>
    </>
  );
};

export default ChoiceCard;
