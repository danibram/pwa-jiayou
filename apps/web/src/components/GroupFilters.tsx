import { createEffect, createSignal, For, Show, type JSX } from 'solid-js';
import type { Topic } from '../data/topics';
import { extraWordsOnDevice, vocabularyLevels } from '../data/vocabulary';
import Icon from './Icon';

interface Props {
  topic?: Topic;
  subtopics: Topic[];
  levels: number[];
  showLevels: boolean;
  onTopic: (id: string) => void;
  onLevels: (levels: number[]) => void;
  children?: JSX.Element;
}

const label = (n: number) => n ? 'HSK ' + n : 'Extra';
const chip = 'flex h-11 shrink-0 items-center gap-1 rounded-tile border border-line px-3 text-sm aria-pressed:bg-ink aria-pressed:text-paper';

function revealSelection(row: HTMLDivElement, selected: () => unknown) {
  createEffect(() => {
    selected();
    queueMicrotask(() => {
      if (row.isConnected) row.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    });
  });
}

export default function GroupFilters(props: Props) {
  const [expanded, setExpanded] = createSignal(false);
  const parent = () => props.topic?.kind === 'subtopic' ? props.topic.parentId : undefined;
  const toggle = (level: number) => props.onLevels(props.levels.includes(level)
    ? props.levels.filter(n => n !== level) : [...props.levels, level].sort());
  const canFilter = () => props.showLevels || props.subtopics.length > 0;
  let trigger: HTMLButtonElement | undefined;

  return (
    <div class="shrink-0" onKeyDown={event => {
      if (event.key === 'Escape' && expanded()) {
        setExpanded(false);
        trigger?.focus();
      }
    }}>
      <div class="flex items-center gap-2 empty:hidden">
        {props.children}
        <Show when={canFilter()}>
          <button ref={trigger} type="button" class="btn-quiet mt-3 h-11 shrink-0 px-3 text-sm" aria-expanded={expanded()}
            onClick={() => setExpanded(open => !open)}>
            <Icon name="sliders" size={18} />Filtros
          </button>
        </Show>
      </div>
      <Show when={canFilter() && expanded()} fallback={
        <Show when={parent() || props.levels.length}>
          <div class="mt-2 flex gap-1 overflow-x-auto no-scrollbar" role="group" aria-label="Filtros activos">
            <Show when={parent()}>{id => (
              <button type="button" class={chip} aria-label={`Quitar ${props.topic?.title}`} onClick={() => props.onTopic(id())}>
                {props.topic?.title}<Icon name="close" size={14} />
              </button>
            )}</Show>
            <For each={props.levels}>{n => (
              <button type="button" class={chip} aria-pressed="true" onClick={() => toggle(n)}>
                {label(n)}<Icon name="close" size={14} />
              </button>
            )}</For>
          </div>
        </Show>
      }>
        <Show when={props.subtopics.length}>
          <div ref={row => revealSelection(row, () => props.topic?.id)} class="mt-2 flex gap-1 overflow-x-auto no-scrollbar" role="group" aria-label="Subtemas">
            <button type="button" class={chip} aria-pressed={!parent()} onClick={() => { const id = parent(); if (id) props.onTopic(id); }}>Todas</button>
            <For each={props.subtopics}>{sub => (
              <button type="button" class={chip} aria-pressed={props.topic?.id === sub.id} onClick={() => props.onTopic(sub.id)}>{sub.title}</button>
            )}</For>
          </div>
        </Show>
        <Show when={props.showLevels}>
          <div ref={row => revealSelection(row, () => props.levels.join())} class="mt-2 flex gap-1 overflow-x-auto no-scrollbar" role="group" aria-label="Filtrar por nivel">
            <button type="button" class={chip} aria-pressed={!props.levels.length} onClick={() => props.onLevels([])}>Todos</button>
            <For each={extraWordsOnDevice().length ? [...vocabularyLevels, 0] : vocabularyLevels}>{n => (
              <button type="button" class={chip} aria-pressed={props.levels.includes(n)} onClick={() => toggle(n)}>{label(n)}</button>
            )}</For>
          </div>
        </Show>
      </Show>
    </div>
  );
}
