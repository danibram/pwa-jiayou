import { createMemo, For, onMount, Show, type Component } from 'solid-js';
import { childGroups, groupLabel, groupPath, groupTitle, isList, levelGroups, levelOfGroup, paneOf, publicLists, searchGroups, type Group } from '../data/explorer';
import { listedThemes, topicById } from '../data/topics';
import { catalogLevel } from '../data/catalog';
import { hskListId } from '../data/lists';
import type { HskLevel } from '../types';
import { wordCount } from '../data/vocabulary';
import { vocabularyStore } from '../stores/vocabularyStore';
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
  /** Carries the query into the word and character search. */
  onSearchWords: (query: string) => void;
  counts: (id: string) => TopicCounts;
}

const PANES: { value: ExplorerPane; label: string }[] = [
  { value: 'temas', label: 'Temas' },
  { value: 'listas', label: 'Listas' },
  { value: 'hsk', label: 'HSK' },
];

const Progress: Component<{ counts: TopicCounts }> = (props) => (
  <Show when={props.counts.met}>
    <TopicBar counts={props.counts} class="mt-1" />
  </Show>
);

function LevelRow(props: { group: Group; level: HskLevel; counts: TopicCounts; open: Props['open'] }) {
  const planned = () => vocabularyStore.isSelected(hskListId(props.level));
  const size = () => `${props.counts.total || wordCount(props.level)} palabras · ${catalogLevel(props.level).count} caracteres`;
  const progress = () => {
    const { total, met, recalled } = props.counts;
    if (!total) return 'Sin descargar';
    if (!met) return '';
    return `${met} ${met === 1 ? 'vista' : 'vistas'} · ${recalled} ${recalled === 1 ? 'recordada' : 'recordadas'}`;
  };
  return (
    <li class="border-b border-line">
      <button type="button" class="flex min-h-[4.75rem] w-full items-center gap-3 py-3 text-left active:bg-ink/5 [@media(max-height:640px)]:min-h-16 [@media(max-height:640px)]:py-2"
        aria-label={[props.group.title, planned() && 'En mi plan', size(), progress()].filter(Boolean).join(', ')}
        onClick={() => props.open(props.group.id)}>
        <span class="w-8 shrink-0 text-center font-hanzi text-3xl leading-none" lang="zh-CN" aria-hidden="true">{props.group.glyph}</span>
        <span class="min-w-0 flex-1">
          <span class="block text-[1.0625rem] font-medium leading-tight">
            {props.group.title}<Show when={planned()}><span class="ml-2 text-xs text-jade">En mi plan</span></Show>
          </span>
          <span class="mt-1 block text-[0.8125rem] text-ink-soft tabular-nums">{size()}</span>
          <Show when={progress()}><span class="mt-1 block text-xs text-ink-soft tabular-nums">{progress()}</span></Show>
          <Progress counts={props.counts} />
        </span>
        <Icon name="next" size={16} class="mx-3.5 shrink-0 text-ink-faint" />
      </button>
    </li>
  );
}

export default function ExplorerGroups(props: Props) {
  let index!: HTMLDivElement;
  onMount(() => { index.scrollTop = props.browse.scroll; });
  /** Lists and HSK levels show even when empty or not downloaded. A topic or Extra without words does not. */
  const shown = (group: Group) => levelOfGroup(group.id) !== undefined || isList(group.id) || props.counts(group.id).total > 0;
  const query = createMemo(() => props.browse.query.trim());
  const pane = () => props.browse.pane ?? 'temas';
  const levels = createMemo(() => levelGroups.filter(group => paneOf(group.id) === pane() && shown(group)));
  const saved = readRecentGroups();
  const recent = createMemo(() => saved.filter(key => {
    const id = key.split('~')[0];
    return paneOf(id) === pane() && groupScreen(key) && groupTitle(id) && topicById(id)?.listed !== false;
  }));
  const found = createMemo(() => searchGroups(query()).filter(shown));

  /** One group. With groups inside it names them, and the arrow shows them in place without leaving the page. */
  const Row: Component<{ group: Group; path?: string }> = (row) => {
    let item!: HTMLLIElement;
    const counts = createMemo(() => props.counts(row.group.id));
    const level = levelOfGroup(row.group.id);
    if (level) return <LevelRow group={row.group} level={level} counts={counts()} open={props.open} />;
    const inside = createMemo(() => (row.path === undefined ? childGroups(row.group.id).filter(shown) : []));
    /** The whole group comes first, so it can be practised without knowing that its own row opens it. */
    const choices = createMemo(() => [{ id: row.group.id, title: 'Todas las palabras' }, ...inside()]);
    const expanded = () => inside().length > 0 && props.browse.expanded === row.group.id;
    const detail = () => {
      if (row.group.id === FAVORITES && !counts().total) return 'Guarda palabras desde su ficha';
      return row.path || (inside().length ? `${counts().total} · ${inside().map((child) => child.title).join(', ')}` : topicCountsLine(counts()));
    };
    return (
      <li ref={item} class="border-b border-line">
        <div class="flex">
          <button type="button" class="flex min-h-[3.25rem] min-w-0 flex-1 items-center gap-3 py-1.5 text-left active:bg-ink/5"
            aria-label={[row.group.title, row.path, topicCountsLine(counts())].filter(Boolean).join(', ')} onClick={() => props.open(row.group.id)}>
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
                    aria-label={`${child.title}${child.id === row.group.id ? ` de ${row.group.title}` : ''}, ${topicCountsLine(childCounts())}`} onClick={() => props.open(child.id)}>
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
            Buscar "{query()}" en palabras y caracteres
          </button>
        </>
      }>
        <Show when={recent().length}>
          <h2 id="recent-groups" class="eyebrow mb-1 mt-4">Practicado hace poco</h2>
          <div role="group" aria-labelledby="recent-groups" class="-mx-4 flex items-center gap-2 overflow-x-auto px-4 no-scrollbar">
            <For each={recent()}>{(key) => (
              <button type="button" class="btn-ghost h-11 shrink-0 gap-1 whitespace-nowrap text-sm font-medium" onClick={() => props.open(key)}>
                {groupLabel(key)} <Icon name="next" size={16} class="text-ink-faint" />
              </button>
            )}</For>
          </div>
        </Show>
        <Show when={pane() === 'temas'}>
          <Section title="Temas" hidden={!recent().length} rows={listedThemes().filter(shown)} />
        </Show>
        <Show when={pane() === 'listas'}>
          <Section title="Mis listas" rows={personalLists.lists()} />
          <Section title="Listas públicas" rows={[...publicLists(), ...levels()]} />
        </Show>
        <Show when={pane() === 'hsk'}>
          <Section title="Niveles" hidden={!recent().length} rows={levels()} />
        </Show>
      </Show>
    </div>
  );
}
