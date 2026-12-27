import { Component, createMemo, For, Show } from 'solid-js';
import { studyStatusOf } from '@jiayou/learning/progress';
import { leadSense } from '@jiayou/content';
import { useLearningStore } from './LearningStoreContext';
import { catalogWords, type VocabularyEntry } from '../data/vocabulary';
import { missingWords, planPhrases } from '../utils/phraseFocus';
import Pinyin from './Pinyin';
import CharacterDetailSheet from './CharacterDetailSheet';
import { WordOrigins } from './origin/CharacterOrigin';
import WordExample from './WordExample';
import WordRef from './WordRef';
import WordRelations from './WordRelations';
import WordSenses from './WordSenses';
import type { StudyStatus } from './TopicProgress';
import { characterStore } from '../stores/characterStore';
import { characterOrWordStub } from '../utils/wordCharacter';
import { characterItemId } from '@jiayou/learning/items';
import { characterExample, characterGloss } from '../utils/wordParts';
import { levelRank } from '../utils/wordOrder';
import { phrasesOf } from '../data/phrases';
import PhraseLine from './PhraseLine';

/** Another HSK word that shares a character, as a usage example. Not one of the word's own parts (好 in 你好): the tiles already show those. */
const relatedWord = (entry: VocabularyEntry) =>
  catalogWords().find((other) =>
    other.id !== entry.id &&
    other.simplified !== entry.simplified &&
    !entry.simplified.includes(other.simplified) &&
    other.level <= Math.max(levelRank(entry), 2) &&
    other.characters.some((char) => entry.characters.includes(char)));

/** What the page adds under an answer: every other use, a sentence, the characters, close words and a word sharing a character. Everything opens in place. */
export const WordDetails: Component<{ entry: VocabularyEntry; onCharacter: (char: string) => void; onWord: (id: string) => void }> = (props) => {
  const store = useLearningStore();
  const phrase = createMemo(() => {
    const { id, level } = props.entry;
    return planPhrases().byWord.get(id) ?? (level && phrasesOf([level]).byWord.get(id));
  });
  const related = () => relatedWord(props.entry);
  const example = () => (!related() && props.entry.characters.length === 1 ? characterExample(props.entry.simplified) : undefined);
  const count = () => props.entry.characters.length;
  return (
    <div class="mx-auto w-full max-w-[34rem] pt-2 text-left" data-testid="word-details">
      {/* The whole meaning first: every use by part of speech, with how it is used. */}
      <WordSenses word={props.entry} compact omitLead={!props.entry.senses[0]?.note} heading={props.entry.senses[0]?.note ? 'Significado' : undefined} class="border-t border-line pt-4" />
      <section class="mt-4 border-t border-line pt-4" aria-label="Caracteres">
        <h3 class="eyebrow">{count() > 1 ? 'Sus caracteres' : 'El carácter'}</h3>
        <div class="mt-2 grid gap-2" style={{ 'grid-template-columns': `repeat(${Math.min(count(), 4)}, minmax(0, 1fr))` }}>
          <For each={props.entry.characters}>{(char, index) => {
            const gloss = () => characterGloss(char);
            const repeated = () => props.entry.characters.filter((part) => part === char).length > 1;
            return (
              <button
                type="button"
                class="tile flex min-h-24 min-w-0 flex-col items-center justify-center gap-1 px-2 py-3 transition-transform active:scale-[0.97]"
                onClick={() => props.onCharacter(char)}
                aria-label={`Ver el carácter ${char}${gloss() ? `, ${gloss()}` : ''}${repeated() ? `, posición ${index() + 1} de ${count()}` : ''}`}
              >
                <span class="block font-hanzi text-[2.75rem] leading-none" lang="zh-CN">{char}</span>
                <Show when={gloss()}><span class="block max-w-full truncate text-sm text-ink-soft">{gloss()}</span></Show>
              </button>
            );
          }}</For>
        </div>
      </section>
      <WordOrigins characters={props.entry.characters} />
      <Show when={phrase()}>{(goal) => (
        <section class="mt-4 border-t border-line pt-4" aria-label="La frase de esta palabra">
          <h3 class="eyebrow">Su frase</h3>
          <PhraseLine phrase={goal()} missing={missingWords(goal(), store).filter((id) => id !== props.entry.id)} onCharacter={props.onCharacter} class="mt-1 text-[1.625rem]" />
          <Show when={goal().pinyin}>{(reading) => <Pinyin text={reading()} class="mt-0.5 block text-sm" />}</Show>
          <p class="mt-1 text-sm text-ink-soft">{goal().spanish}</p>
        </section>
      )}</Show>
      <WordExample word={props.entry} omit={phrase()?.chinese} onCharacter={props.onCharacter} class="mt-4 border-t border-line pt-4" />
      <WordRelations word={props.entry} onOpenWord={props.onWord} />
      <Show when={related()}>{(other) => (
        <section class="mt-4 border-t border-line pt-4" aria-label="Aparece en">
          <h3 class="eyebrow">Aparece en</h3>
          <div class="mt-2">
            <WordRef row hanzi={other().simplified} pinyin={other().pinyin} gloss={leadSense(other().senses)} focus={props.entry.simplified} onOpen={() => props.onWord(other().id)} />
          </div>
        </section>
      )}</Show>
      {/* A one-character word with no other word to show it in (的, 了) gets its curated example. */}
      <Show when={example()}>{(shown) => (
        <section class="mt-4 border-t border-line pt-4" aria-label="Ejemplo">
          <h3 class="eyebrow">Ejemplo</h3>
          <p class="mt-1 flex flex-wrap items-baseline gap-x-2 text-ink">
            <span class="font-hanzi text-[1.5rem] leading-none" lang="zh-CN">{shown().word}</span>
            <Pinyin word text={shown().pinyin} class="text-base font-medium whitespace-nowrap" />
          </p>
          <p class="mt-0.5 text-sm text-ink-soft">{shown().es}</p>
        </section>
      )}</Show>
    </div>
  );
};

export function ReviewCharacter(props: {
  char: string;
  currentWord?: VocabularyEntry;
  onCharacter: (char: string) => void;
  onWord: (id: string) => void;
  onBack?: () => void;
  onClose: () => void;
  onStrokes: (char: string) => void;
}) {
  const store = useLearningStore();
  const charStatus = (char: string): StudyStatus | undefined => {
    const status = store.status(characterItemId(char));
    return status === 'new' ? undefined : studyStatusOf(status);
  };

  return <Show when={characterOrWordStub(props.char, characterStore.state.characters)}>{(record) => (
    <CharacterDetailSheet
      character={record()}
      currentWord={props.currentWord}
      quietStrokes
      status={charStatus(props.char)}
      onOpenCharacter={props.onCharacter}
      onOpenWord={props.onWord}
      onBack={props.onBack}
      onStrokes={() => {
        props.onClose();
        props.onStrokes(props.char);
      }}
      onClose={props.onClose}
    />
  )}</Show>;
}
