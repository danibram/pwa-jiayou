import { createSignal, For, Show } from 'solid-js';
import type { Phrase } from '@jiayou/content';
import Pinyin from '../../Pinyin';
import PhraseLine from '../../PhraseLine';
import SpeakButton from '../../SpeakButton';

/** How many sentences fit before the rest wait behind a button. */
const FIRST = 2;

/** The meaning waits for a tap, so the learner reads the sentence before being told. */
const ReadPhrase = (props: { phrase: Phrase }) => {
  const [shown, setShown] = createSignal(false);
  return (
    <div class="mt-3 first-of-type:mt-2">
      <div class="flex items-center gap-3">
        <PhraseLine phrase={props.phrase} missing={[]} class="min-w-0 flex-1 text-[1.75rem]" />
        <SpeakButton pinyin={props.phrase.pinyin ?? props.phrase.chinese} hanzi={props.phrase.chinese} label={`Escuchar ${props.phrase.chinese}`} />
      </div>
      <button type="button" class="inline-flex min-h-11 items-center text-[0.9375rem] font-medium underline decoration-ink/30 underline-offset-4"
        aria-expanded={shown()} aria-label={`¿Qué dice ${props.phrase.chinese}?`} onClick={() => setShown(!shown())}>¿Qué dice?</button>
      <Show when={shown()}>
        <div class="pb-2">
          <Show when={props.phrase.pinyin}>{(reading) => <Pinyin text={reading()} class="block text-sm" />}</Show>
          <p class="mt-0.5 text-[1.0625rem]">{props.phrase.spanish}</p>
        </div>
      </Show>
    </div>
  );
};

/** The sentences whose words the learner has all met since the session. */
export default function PhraseReward(props: { read: readonly Phrase[] }) {
  const [all, setAll] = createSignal(false);
  const rest = () => props.read.length - FIRST;
  return (
        <section class="study-reward mt-5 rounded-tile border border-gold/50 bg-gold/10 px-4 pb-2 pt-4 text-left" aria-label="Frases con tus palabras nuevas">
          <h3 class="font-display text-xl">{props.read.length === 1 ? 'Prueba a leer esta frase' : 'Prueba a leer estas frases'}</h3>
          <For each={all() ? props.read : props.read.slice(0, FIRST)}>{(phrase) => <ReadPhrase phrase={phrase} />}</For>
          <Show when={rest() > 0}>
            <button type="button" class="inline-flex min-h-11 items-center text-[0.9375rem] text-ink-soft" aria-expanded={all()} onClick={() => setAll(!all())}>{all() ? 'Ver menos' : rest() === 1 ? 'Ver 1 frase más' : `Ver ${rest()} frases más`}</button>
          </Show>
        </section>
  );
}
