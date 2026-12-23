import { For, Show } from 'solid-js';
import type { Phrase } from '@jiayou/content';
import { findWord } from '../data/vocabulary';
import { preferTraditional } from './ScriptSwitch';

interface Props {
  phrase: Phrase;
  /** The words still to learn, in a lighter ink. */
  missing: readonly string[];
  /** Opens a character of the sentence. */
  onCharacter?: (char: string) => void;
  class?: string;
}

/** A sentence, in the script the learner chose. */
export default function PhraseLine(props: Props) {
  const shown = (text: string, wordId: string) => {
    const traditional = preferTraditional() ? findWord(wordId)?.traditional : undefined;
    return Array.from(traditional && Array.from(traditional).length === Array.from(text).length ? traditional : text);
  };
  return (
    <>
      <p class={`text-balance font-hanzi leading-snug ${props.class ?? ''}`} lang={preferTraditional() ? 'zh-TW' : 'zh-CN'}>
        <For each={props.phrase.parts}>{(part, index) => (
          <Show when={part.wordId} fallback={part.text}>{(wordId) => (
            <>
              {/* A line may break between words, never before the punctuation that follows one. */}
              <span class="whitespace-nowrap" classList={{ 'text-ink/60': props.missing.includes(wordId()) }}>
                <Show when={props.onCharacter} fallback={shown(part.text, wordId()).join('')}>{(open) => (
                  <For each={Array.from(part.text)}>{(char, at) => (
                    <button type="button" class="active:bg-ink/10" aria-label={`${char} en la frase`} onClick={() => open()(char)}>{shown(part.text, wordId())[at()]}</button>
                  )}</For>
                )}</Show>
              </span>
              <Show when={props.phrase.parts[index() + 1]?.wordId}><wbr /></Show>
            </>
          )}</Show>
        )}</For>
      </p>
      <Show when={props.missing.length}>
        <p class="sr-only">Por aprender: {props.missing.map((id) => findWord(id)?.simplified).join(', ')}</p>
      </Show>
    </>
  );
}
