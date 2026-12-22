import { createMemo, For, onMount, Show, type Component } from 'solid-js';
import { childGroups, groupLabel, groupPath, groupTitle, levelGroups, paneOf, publicLists, searchGroups, type Group } from '../data/explorer';
import { listedThemes, topicById, topicTags } from '../data/topics';
import { groupScreen, type ExplorerPane, type VocabularyBrowseState } from '../screen';
import { FAVORITES, personalLists } from '../stores/personalLists';
import { readRecentGroups } from '../stores/recentGroups';
import Icon from './Icon';
import SearchTabs from './SearchTabs';
import { TopicBar, topicCountsLine, type TopicCounts } from './TopicProgress';

interface Props {
  browse: VocabularyBrowseState;
  onBrowse: (changes: Partial<VocabularyBrowseState>) => void;
  /** Opens a group by its practice key, which may carry a level filter. */
  open: (key: string) => void;
  /** Looks for the text among the words of the plan instead of among the groups. */
  onSearchWords: (query: string) => void;
  counts: (id: string) => TopicCounts;
}

const PANES: { value: ExplorerPane; label: string }[] = [
  { value: 'temas', label: 'Temas' },
  { value: 'listas', label: 'Listas' },
  { value: 'hsk', label: 'HSK' },
];

const Progress: Component<{ counts: TopicCounts }> = (props) => (
  <Show when={props.counts.learning + props.counts.mastered + (props.counts.seen ?? 0)}>
    <TopicBar counts={props.counts} class="mt-1" />
  </Show>
);

export default function ExplorerGroups(props: Props) {
  let index!: HTMLDivElement;
  onMount(() => { index.scrollTop = props.browse.scroll; });
  const isLevel = (id: string) => /^level-[1-6]$/.test(id);
  /** Lists and HSK levels show even when empty or not downloaded. A topic or Extra without words does not. */
  const shown = (group: Group) => isLevel(group.id) || paneOf(group.id) === 'listas' || props.counts(group.id).total > 0;
  const countsLine = (id: string, counts: TopicCounts) => isLevel(id) && !counts.total ? 'sin descargar' : topicCountsLine(counts, true);
  const query = createMemo(() => props.browse.query.trim());
  const pane = () => props.browse.pane ?? 'temas';
  const saved = readRecentGroups();
  const recent = createMemo(() => saved.filter((key) => groupScreen(key) && groupTitle(key) && topicById(key.split('~')[0])?.listed !== false));
  const found = createMemo(() => searchGroups(query()).filter(shown));

  /** One group. With groups inside it names them, and the arrow shows them in place without leaving the page. */
  const Row: Component<{ group: Group; path?: string }> = (row) => {
    let item!: HTMLLIElement;
    const counts = createMemo(() => props.counts(row.group.id));
    const inside = createMemo(() => (row.path === undefined ? childGroups(row.group.id).filter(shown) : []));
    /** The whole group comes first, so it can be practised without knowing that its own row opens it. */
    const choices = createMemo(() => [{ id: row.group.id, title: 'Todas las palabras' }, ...inside()]);
    const expanded = () => inside().length > 0 && props.browse.expanded === row.group.id;
    const detail = () => row.path || (inside().length ? `${counts().total} · ${inside().map((child) => child.title).join(', ')}` : countsLine(row.group.id, counts()));
    return (
      <li ref={item} class="border-b border-line">
        <div class="flex">
          <button type="button" class="flex min-h-[3.25rem] min-w-0 flex-1 items-center gap-3 py-1.5 text-left active:bg-ink/5"
            aria-label={[row.group.title, row.path, countsLine(row.group.id, counts())].filter(Boolean).join(', ')} onClick={() => props.open(row.group.id)}>
            <span class="w-8 shrink-0 text-center font-hanzi text-2xl leading-none" aria-hidden="true">{row.group.id === FAVORITES ? '☆' : row.group.glyph ?? '单'}</span>
            <span class="min-w-0 flex-1">
              <span class="block text-[0.9375rem] font-medium leading-tight">{row.group.title}</span>
              <span class="mt-0.5 block truncate text-xs text-ink-soft tabular-nums">{detail()}</span>
              <Progress counts={counts()} />
            </span>
          </button>
          <Show when={inside().length} fallback={<span class="flex w-11 shrink-0 items-center justify-center text-ink-faint"><Icon name="next" size={16} /></span>}>
            <button type="button" class="flex w-11 shrink-0 items-center justify-center rounded-tile text-ink-soft active:bg-ink/5"
              aria-expanded={expanded()} aria-label={`Ver lo que hay en ${row.group.title}`}
              onClick={() => {
                props.onBrowse({ expanded: expanded() ? undefined : row.group.id });
                queueMicrotask(() => item.scrollIntoView?.({ block: 'nearest' }));
              }}>
              <Icon name="next" size={18} class={`transition-transform duration-200 ${expanded() ? '-rotate-90' : 'rotate-90'}`} />
            </button>
          </Show>
        </div>
        <Show when={expanded()}>
          <ul aria-label={row.group.title} class="mb-2 ml-4 border-l-2 border-line pl-3">
            <For each={choices()}>{(child) => {
              const childCounts = createMemo(() => props.counts(child.id));
              return (
                <li>
                  <button type="button" class="flex min-h-11 w-full items-center gap-3 rounded-tile px-2 text-left active:bg-ink/5"
                    aria-label={`${child.title}${child.id === row.group.id ? ` de ${row.group.title}` : ''}, ${topicCountsLine(childCounts(), true)}`} onClick={() => props.open(child.id)}>
                    <span class="min-w-0 flex-1">
                      <span class="block text-sm leading-tight" classList={{ 'font-medium': child.id === row.group.id }}>{child.title}</span>
                      <Progress counts={childCounts()} />
                    </span>
                    <span class="shrink-0 text-xs tabular-nums text-ink-soft">{childCounts().total}</span>
                    <Icon name="next" size={14} class="mr-2.5 shrink-0 text-ink-faint" />
                  </button>
                </li>
              );
            }}</For>
          </ul>
        </Show>
      </li>
    );
  };

  const Section: Component<{ title: string; hidden?: boolean; rows: Group[] }> = (section) => (
    <Show when={section.rows.length}>
      <Show when={!section.hidden}><h2 class="eyebrow mb-1 mt-4">{section.title}</h2></Show>
      <ul aria-label={section.title}><For each={section.rows}>{(group) => <Row group={group} />}</For></ul>
    </Show>
  );

  return (
    <div ref={index} onScroll={(event) => props.onBrowse({ scroll: event.currentTarget.scrollTop })}
      // As wide as the screen: the tabs and the recent groups reach its edges, and would scroll it sideways.
      class="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-5 no-scrollbar">
      <SearchTabs class="mt-1"
        tabs={{ label: 'Qué ver', options: PANES, value: pane(), onChange: (next) => props.onBrowse({ pane: next, expanded: undefined }) }}
        search={{ label: 'Buscar un tema o una lista', placeholder: 'Tema, lista o nivel', value: props.browse.query, onInput: (query) => props.onBrowse({ query, scroll: 0 }) }} />
      <Show when={!query()} fallback={
        <>
          <ul aria-label="Temas y listas encontrados" class="mt-2">
            <For each={found()}>{(group) => <Row group={group} path={groupPath(group.id)} />}</For>
          </ul>
          <Show when={!found().length}><p role="status" class="mt-4 text-center text-sm text-ink-soft">Ningún tema ni lista se llama así.</p></Show>
          <button type="button" class="btn-quiet mt-4 min-h-11 w-full px-4 py-2 text-sm" onClick={() => props.onSearchWords(query())}>
            Buscar "{query()}" en mi plan
          </button>
        </>
      }>
        <Show when={recent().length}>
          <div role="group" aria-label="Practicado hace poco" class="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 no-scrollbar">
            <Icon name="replay" size={16} class="shrink-0 text-ink-faint" />
            <For each={recent()}>{(key) => (
              <button type="button" class="btn-quiet h-11 shrink-0 whitespace-nowrap px-3 text-sm font-medium" onClick={() => props.open(key)}>{groupLabel(key)}</button>
            )}</For>
          </div>
        </Show>
        <Show when={pane() === 'temas'}>
          <Section title="Temas" hidden rows={listedThemes().filter(shown)} />
          <Section title="Etiquetas" rows={topicTags().filter(shown)} />
        </Show>
        <Show when={pane() === 'listas'}>
          <Section title="Mis listas" rows={personalLists.lists()} />
          <Section title="Listas públicas" rows={publicLists()} />
        </Show>
        <Show when={pane() === 'hsk'}>
          <Section title="Niveles" hidden rows={levelGroups.filter(shown)} />
        </Show>
      </Show>
    </div>
  );
}
