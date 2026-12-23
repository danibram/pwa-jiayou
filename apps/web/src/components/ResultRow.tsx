import { Component, Show } from 'solid-js';
import Icon from './Icon';
import Pinyin from './Pinyin';
import { statusWord, type StudyStatus } from './TopicProgress';

interface ResultRowProps {
  hanzi: string;
  pinyin: string;
  meaning: string;
  /** The level or source. Left out where every row would say the same. */
  badge?: string;
  showChevron?: boolean;
  /** Outside the levels the learner studies: the badge goes quiet. */
  outsidePlan?: boolean;
  status?: StudyStatus;
  /** The row is a character, so its status is masculine. */
  character?: boolean;
  /** One quiet extra line: an example or the topics. */
  detail?: string;
  label?: string;
  class?: string;
  onClick: () => void;
}

/** Hanzi size steps down with length so 1 to 4 characters fit the same column. */
const hanziSize = (text: string) => {
  const n = [...text].length;
  if (n <= 1) return 'text-[2rem]';
  if (n === 2) return 'text-[1.625rem]';
  if (n === 3) return 'text-[1.25rem]';
  return 'text-[1rem]';
};

/** One search result. Word search and character search share it. */
const ResultRow: Component<ResultRowProps> = (props) => (
  <button
    type="button"
    onClick={() => props.onClick()}
    aria-label={props.label}
    class={`flex w-full items-center gap-3 text-left active:bg-ink/5 ${props.class ?? ''}`}
  >
    <span
      lang="zh-CN"
      class={`w-[4.5rem] shrink-0 whitespace-nowrap text-center font-hanzi leading-none text-ink ${hanziSize(props.hanzi)}`}
    >
      {props.hanzi}
    </span>
    <span class="min-w-0 flex-1">
      <Pinyin text={props.pinyin} class="block truncate text-[0.9375rem] font-medium" />
      <span class="mt-0.5 block truncate text-sm text-ink first-letter:uppercase">{props.meaning}</span>
      <Show when={props.detail}>
        <span class="mt-0.5 block truncate text-xs text-ink-soft">{props.detail}</span>
      </Show>
    </span>
    <span class="flex shrink-0 flex-col items-end gap-1 text-xs">
      <Show when={props.status}>{(status) => (
        <span class="first-letter:uppercase" classList={{
          'font-semibold text-jade': status() === 'recalled' || status() === 'mastered',
          'font-medium text-ink': status() === 'learning',
          'text-ink-soft': status() === 'new',
        }}>{statusWord(status(), !props.character)}</span>
      )}</Show>
      <Show when={props.badge}>
        <span class="tabular-nums" classList={{ 'text-ink-soft': !props.outsidePlan, 'text-ink-faint': props.outsidePlan }}>{props.badge}</span>
      </Show>
    </span>
    <Show when={props.showChevron !== false}><Icon name="next" size={16} class="shrink-0 text-ink-faint" /></Show>
  </button>
);

export default ResultRow;
