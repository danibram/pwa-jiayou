import { For, Show } from 'solid-js';
import type { Phrase } from '@jiayou/content';
import { findWord } from '../data/vocabulary';
import { indexRowFor } from '../utils/characterSearch';
import { preferTraditional } from './ScriptSwitch';

interface Props {
  phrase: Phrase;
  /** The words still to learn, in a lighter ink. */
  missing: readonly string[];
  highlight?: string;
  highlightCharacter?: string;
  /** Opens a character of the sentence. */
  onCharacter?: (char: string) => void;
  class?: string;
}

/** A sentence, in the script the learner chose. */
export default function PhraseLine(props: Props) {
  const shown = (text: string, wordId?: string) => {
    if (!wordId) return Array.from(text, (char) => preferTraditional() ? indexRowFor(char)?.traditional ?? char : char);
    const traditional = preferTraditional() ? findWord(wordId)?.traditional : undefined;
    return Array.from(traditional && Array.from(traditional).length === Array.from(text).length ? traditional : text);
  };
  return (
    <>
      <p class={`text-balance font-hanzi leading-snug ${props.class ?? ''}`} lang={preferTraditional() ? 'zh-TW' : 'zh-CN'}>
        <For each={props.phrase.parts}>{(part, index) => (
          <Show when={part.wordId || part.context} fallback={part.text}>
            {/* A line may break between words, never before the punctuation that follows one. */}
            <span class="whitespace-nowrap" classList={{ 'text-ink/60': !!part.wordId && props.missing.includes(part.wordId), 'border-b-2 border-ink/60': (!!part.wordId && props.highlight === part.wordId) || props.highlightCharacter === part.text }}>
              <Show when={props.onCharacter} fallback={shown(part.text, part.wordId).join('')}>{(open) => (
                <For each={Array.from(part.text)}>{(char, at) => (
                  <button type="button" class="active:bg-ink/10" aria-label={`${char} en la frase`} onClick={() => open()(char)}>{shown(part.text, part.wordId)[at()]}</button>
                )}</For>
              )}</Show>
            </span>
            <Show when={props.phrase.parts[index() + 1]?.wordId || props.phrase.parts[index() + 1]?.context}><wbr /></Show>
          </Show>
        )}</For>
      </p>
      <Show when={props.missing.length}>
        <p class="sr-only">Por aprender: {props.missing.map((id) => findWord(id)?.simplified).join(', ')}</p>
      </Show>
    </>
  );
}
