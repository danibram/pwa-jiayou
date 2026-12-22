import type { Component } from 'solid-js';
import { FAVORITES } from '../stores/personalLists';
import Icon from './Icon';
import { TopicBar, topicCountsLine, type TopicCounts } from './TopicProgress';

export interface Group { id: string; title: string; glyph?: string }

/** A list, topic or sublist the learner can open, with how much of it they know. */
const GroupRow: Component<{ group: Group; counts: TopicCounts; onOpen: () => void }> = (props) => (
  <button type="button" class="w-full py-2.5 text-left active:bg-ink/5"
    aria-label={props.group.title + ', ' + topicCountsLine(props.counts, true)} onClick={() => props.onOpen()}>
    <span class="flex min-h-11 items-center gap-3">
      <span class="w-8 shrink-0 text-center font-hanzi text-2xl" aria-hidden="true">{props.group.id === FAVORITES ? '☆' : props.group.glyph ?? '单'}</span>
      <span class="min-w-0 flex-1">
        <span class="block truncate font-medium">{props.group.title}</span>
        <span class="block truncate text-xs text-ink-soft tabular-nums">{topicCountsLine(props.counts, true)}</span>
      </span>
      <Icon name="next" size={16} class="shrink-0 text-ink-faint" />
    </span>
    <TopicBar counts={props.counts} class="ml-11 mr-6 mt-1" />
  </button>
);

export default GroupRow;
