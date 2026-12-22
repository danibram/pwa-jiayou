import { For, Show, onMount } from 'solid-js';
import { levelGroups, publicLists } from '../data/explorer';
import { listedThemes, topicTags } from '../data/topics';
import { extraWordsOnDevice } from '../data/vocabulary';
import { personalLists } from '../stores/personalLists';
import GroupRow, { type Group } from './GroupRow';
import type { TopicCounts } from './TopicProgress';

interface Props {
  scroll: number;
  onScroll: (scroll: number) => void;
  open: (id: string) => void;
  counts: (id: string) => TopicCounts;
}

export default function ExplorerGroups(props: Props) {
  let index!: HTMLDivElement;
  onMount(() => { index.scrollTop = props.scroll; });
  const section = (title: string, rows: Group[]) => (
    <Show when={rows.length}>
      <h2 class="eyebrow mb-1 mt-5">{title}</h2>
      <ul aria-label={title}>
        <For each={rows}>{group =>
          <li class="border-b border-line">
            <GroupRow group={group} counts={props.counts(group.id)} onOpen={() => props.open(group.id)} />
          </li>
        }</For>
      </ul>
    </Show>
  );
  return (
    <div ref={index} onScroll={event => props.onScroll(event.currentTarget.scrollTop)}
      class="min-h-0 flex-1 overflow-y-auto pb-5 no-scrollbar">
      {section('Mis listas', personalLists.lists())}
      {section('Listas públicas', publicLists())}
      <h2 class="eyebrow mb-2 mt-5">Por nivel</h2>
      <div class="grid grid-cols-3 gap-2">
        <For each={levelGroups.filter(row => row.id !== 'level-0' || extraWordsOnDevice().length)}>{row =>
          <button type="button" class="btn-quiet h-11 text-sm" onClick={() => props.open(row.id)}>{row.title}</button>
        }</For>
      </div>
      {section('Temas', listedThemes().filter(t => props.counts(t.id).total > 0))}
      {section('Etiquetas', topicTags().filter(t => props.counts(t.id).total > 0))}
    </div>
  );
}
