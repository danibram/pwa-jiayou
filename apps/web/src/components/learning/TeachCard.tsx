import { Component, createEffect, JSX, on, Show } from 'solid-js';
import { STUDY_RULES, type ExposureCard } from '@jiayou/learning/types';
import Icon from '../Icon';
import { speakWord } from '../../utils/speech';
import { AnswerPanel, canAutoplayCard, CardScroll, HanziBlock } from './parts';
import type { LearningSessionActions, LearningSessionView } from './types';

interface TeachCardProps {
  card: ExposureCard;
  view: LearningSessionView;
  actions: LearningSessionActions;
  details?: JSX.Element;
  onCharacter?: (char: string) => void;
}

/**
 * A word shown to learn it: the characters, the reading, the meaning and its sound. Nothing to answer.
 *
 * Its step comes from the controller (`view.lesson`). A first teaching the learner may claim (`ask`)
 * shows only the characters with "Ya la sé" and "Enséñamela", so a claim never follows an answer on
 * screen. "Ya la sé" goes to the meaning check; "Enséñamela" opens the lesson (`open`), recorded on
 * Continuar. A word taught before (`again`) opens straight on the lesson and says so.
 */
const TeachCard: Component<TeachCardProps> = (props) => {
  const key = props.view.cardKey;
  const busy = () => props.view.state !== 'presenting';
  const gated = () => props.view.lesson?.mode === 'ask';
  const again = () => !!props.view.lesson?.again;
  const heading = () => {
    if (props.card.reason === 'preview') return 'Práctica libre';
    if (props.card.reason === 'already-known') return 'Ya la sabías';
    return again() ? 'Otra vez' : 'Palabra nueva';
  };
  // A new word is heard as it is first shown. A failure here is not a failed card: the button stays.
  createEffect(on([() => props.card.id, gated], ([, closed]) => {
    const audio = props.card.audio;
    if (!closed && props.view.speechAvailable && audio && canAutoplayCard()) speakWord(audio.pinyin, audio.hanzi);
  }));
  return (
    <>
      <CardScroll showDetails={!gated()} details={props.details}>
        <p class="eyebrow mb-3">{heading()}</p>
        <Show when={again()}>
          <p class="mb-3 text-xs text-ink-soft" data-testid="teach-again">Fíjate en el significado. Luego volverás a intentarlo.</p>
        </Show>
        <Show when={props.card.reason === 'teaching' && props.view.claimsUsedUp}>
          <p class="mb-3 text-xs text-ink-soft" data-testid="claims-used-up">Hoy ya has usado los {STUDY_RULES.alreadyKnownPerDay} «Ya la sé». Mañana vuelven.</p>
        </Show>
        <Show when={!gated()} fallback={
          <>
            <button type="button" class="w-full rounded-tile active:scale-[0.98]" disabled={busy()}
              aria-label={`Ver significado de ${props.card.answer.characters}`} onClick={() => props.actions.openLesson(key)}>
              <HanziBlock characters={props.card.answer.characters} />
            </button>
            <p class="mt-5 text-lg font-semibold">¿Ya sabes qué significa?</p>
            <Show when={props.view.position === 0}>
              <p class="mt-2 max-w-[16rem] text-sm text-ink-soft">Toca la palabra para descubrirlo o elige «Ya la sé» para ponerte a prueba.</p>
            </Show>
          </>
        }>
          <HanziBlock characters={props.card.answer.characters} compact onCharacter={props.onCharacter} />
          <AnswerPanel
            answer={props.card.answer}
            audio={props.card.audio}
            speechAvailable={props.view.speechAvailable}
          />
        </Show>
      </CardScroll>
      <Show when={gated()} fallback={
        <button type="button" class="btn-ink h-14 w-full" disabled={busy()} onClick={() => props.actions.continue(key)}>
          {props.view.nextIsPractice ? 'Practicar' : 'Continuar'} <Icon name="next" size={18} />
        </button>
      }>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" class="btn-quiet h-14 px-3" disabled={busy()} onClick={() => props.actions.knowIt(key)}>Ya la sé</button>
          <button type="button" class="btn-ink h-14" disabled={busy()} onClick={() => props.actions.openLesson(key)}>Enséñamela</button>
        </div>
      </Show>
    </>
  );
};

export default TeachCard;
