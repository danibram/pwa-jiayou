import { Component, createEffect, createMemo, createSignal, For, onCleanup, Show, untrack } from 'solid-js';
import { formatPinyinWord } from '@jiayou/chinese';
import SpeakButton from '../components/SpeakButton';
import TopBar from '../components/TopBar';
import Pinyin from '../components/Pinyin';
import Icon from '../components/Icon';
import ScriptSwitch, { createHanziForms } from '../components/ScriptSwitch';
import RiceGrid from '../components/RiceGrid';
import CharacterGrid from '../components/CharacterGrid';
import SearchField from '../components/SearchField';
import SegmentedPicker from '../components/SegmentedPicker';
import ResultRow from '../components/ResultRow';
import { isWordRecalled } from '../utils/progressSummary';
import { statusWord, TopicBar, topicCountsLine, type StudyStatus, type TopicCounts } from '../components/TopicProgress';
import { rankBy, searchKey } from '../utils/searchRank';
import { characterTerms, indexRowFor, searchCharacters, type KnownCharacter } from '../utils/characterSearch';
import { glossHead } from '@jiayou/chinese';
import { mainMeaning } from '@jiayou/chinese';
import CharacterDetailSheet from '../components/CharacterDetailSheet';
import SoundAlike, { type SoundAlikeItem } from '../components/SoundAlike';
import { familyByChar, linkedIds, wordSoundAlikes } from '../utils/wordDetail';
import { leadSense, sensesText, topicMembers } from '@jiayou/content';
import StatusSeal from '../components/StatusSeal';
import WordRef from '../components/WordRef';
import WordRelations from '../components/WordRelations';
import WordSenses from '../components/WordSenses';
import WordExample from '../components/WordExample';
import { characterOrWordStub } from '../utils/wordCharacter';
import { characterStore } from '../stores/characterStore';
import { allWords, extraWordsOnDevice, findWord, vocabularyLevels, type VocabularyEntry } from '../data/vocabulary';
import { currentTopics, subtopicsOf, topicById, type Topic } from '../data/topics';
import { groupCharacters, groupFilter, groupPath, groupTitle, paneOf, parentOf, sublistsOf } from '../data/explorer';
import GroupRow from '../components/GroupRow';
import { loadLevelWords } from '../utils/levelPacks';
import { FAVORITES, personalLists } from '../stores/personalLists';
import ExplorerGroups from '../components/ExplorerGroups';
import ListPicker from '../components/ListPicker';
import { rememberGroup } from '../stores/recentGroups';
import { stopSpeech } from '../utils/speech';
import { vocabularyStore } from '../stores/vocabularyStore';
import { characterItemId, wordItemId } from '@jiayou/learning/items';
import { useLearningStore } from '../components/LearningStoreContext';
import { studyStatusOf } from '@jiayou/learning/progress';
import { groupScreen, type VocabularyBrowseState, type VocabularyPanel } from '../screen';
export type { VocabularyBrowseState } from '../screen';

interface Props {
  onBack: (parent: VocabularyBrowseState) => void;
  panel?: VocabularyPanel;
  onPanel?: (panel?: VocabularyPanel) => void;
  onStrokes: (char: string) => void;
  wordId?: string;
  onSelect: (id?: string) => void;
  onPractice: (id: string) => void;
  /** Writes the characters of the group on screen, by its practice key. */
  onWrite: (key: string) => void;
  browse: VocabularyBrowseState;
  onBrowse: (state: VocabularyBrowseState) => void;
}

type Row =
  | { kind: 'list'; list: Topic }
  | { kind: 'word'; word: VocabularyEntry; key: ReturnType<typeof searchKey> }
  | { kind: 'char'; char: KnownCharacter; key: ReturnType<typeof searchKey> };

type FoundRow = Exclude<Row, { kind: 'list' }>;

/** A new publication replaces each record and its search key together. */
const rowCache = new WeakMap<VocabularyEntry | KnownCharacter, FoundRow>();
const rowFor = (item: VocabularyEntry | KnownCharacter): FoundRow => {
  const cached = rowCache.get(item);
  if (cached) return cached;
  const row: FoundRow = 'character' in item ? {
    kind: 'char',
    char: item,
    key: searchKey(characterTerms(item)),
  } : {
    kind: 'word',
    word: item,
    key: searchKey({ hanzi: [item.simplified, item.traditional], pinyin: item.pinyin, gloss: sensesText(item.senses) }),
  };
  rowCache.set(item, row);
  return row;
};

const ROW_HEIGHT = 76;
const OVERSCAN = 4;
/** Words a group needs before it offers filters and search. */
const SEARCHABLE = 20;
const allLevels: number[] = [];

const revealSelection = (element: HTMLDivElement, selected: () => string) => {
  createEffect(() => {
    selected();
    queueMicrotask(() => {
      if (!element.isConnected) return;
      const chip = element.querySelector<HTMLElement>('[aria-pressed="true"]');
      chip?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    });
  });
};

const Vocabulario: Component<Props> = (props) => {
  const store = useLearningStore();
  const isNew = (id: string) => store.status(wordItemId(id)) === 'new';
  const isPending = (id: string) => inPlan().has(id) && store.isPendingToday(wordItemId(id));
  const [audioError, setAudioError] = createSignal(false);
  /** The character opened from this word's tiles, shown in the same detail as search. */
  const [localPanel, setLocalPanel] = createSignal<VocabularyPanel>();
  const panel = () => props.onPanel ? props.panel : localPanel();
  const showPanel = (value?: VocabularyPanel) => props.onPanel ? props.onPanel(value) : setLocalPanel(value);
  const setCharOpen = (id?: string) => showPanel(id ? { kind: 'character', id } : undefined);
  const openRecord = createMemo(() => {
    const active = panel();
    const char = active?.kind === 'character' ? active.id : undefined;
    return char ? characterOrWordStub(char, characterStore.state.characters) : undefined;
  });
  /** Writing status from the learning log. Undefined for a character outside HSK or never taught. */
  const charStatus = (char: string): StudyStatus | undefined => {
    const status = store.status(characterItemId(char));
    return status === 'new' ? undefined : studyStatusOf(status);
  };
  onCleanup(stopSpeech);
  const words = allWords;
  const picking = createMemo(() => {
    const active = panel();
    return active?.kind === 'lists' ? findWord(active.id) : undefined;
  });
  const [loadError, setLoadError] = createSignal(false);
  const [loading, setLoading] = createSignal(false);
  const loadCatalog = async () => {
    setLoading(true);
    setLoadError(false);
    try { await loadLevelWords(vocabularyLevels); }
    catch { setLoadError(true); }
    finally { setLoading(false); }
  };
  /** Buscar looks only in the plan. The menu goes from there to Temas without leaving this page. */
  const needsCatalog = createMemo(() => props.browse.choosingTopic || !!props.browse.topic || (!!props.wordId && !findWord(props.wordId)));
  createEffect(() => {
    if (!needsCatalog()) return;
    untrack(() => void loadCatalog());
    window.addEventListener('online', loadCatalog);
    onCleanup(() => window.removeEventListener('online', loadCatalog));
  });
  const savedWords = createMemo(() => new Set(personalLists.lists().flatMap(list => list.wordIds)));
  const saveButton = (word: VocabularyEntry) => (
    <button type="button" class="btn-ghost mt-2 h-11 w-full gap-2 text-sm" classList={{ 'text-jade': savedWords().has(word.id) }}
      aria-haspopup="dialog" onClick={() => showPanel({ kind: 'lists', id: word.id })}>
      <Icon name={savedWords().has(word.id) ? 'check' : 'plus'} size={18} />
      {savedWords().has(word.id) ? 'Guardada en tus listas' : 'Guardar en una lista'}
    </button>
  );
  const selected = createMemo(() => (props.wordId ? findWord(props.wordId) : undefined));
  const update = (changes: Partial<VocabularyBrowseState>) => {
    if (changes.scroll === 0 && list) list.scrollTop = 0;
    props.onBrowse({ ...props.browse, ...changes });
  };
  /** `browse.topic` holds the one topic being practised, or '' for the whole list. */
  const topic = createMemo(() => props.browse.topic);
  const choosingTopic = createMemo(() => props.browse.choosingTopic);
  const filter = createMemo(() => props.browse.filter ?? allLevels);
  const practiceKey = () => topic() + (filter().length ? '~' + filter().join('') : '');
  const chosenTopics = createMemo(() => (topic() ? [practiceKey()] : []));
  const activeTopic = createMemo(() => (topic() ? topicById(topic()) : undefined));
  const themeSubtopics = createMemo(() => {
    const topic = activeTopic();
    if (!topic) return [];
    const themeId = topic.kind === 'subtopic' ? topic.parentId : topic.kind === 'theme' ? topic.id : undefined;
    if (!themeId) return [];
    return subtopicsOf(themeId).filter((sub) => words().some((word) => word.topicIds.includes(sub.id)));
  });
  const selectedWords = createMemo(() => vocabularyStore.getSelectedWords());
  const inPlan = createMemo(() => new Set(selectedWords().map(w => w.id)));
  const levels = createMemo(() => vocabularyStore.studiedLevels());
  const myLevels = () => !!filter().length && levels().join() === filter().join();
  const charInPlan = (char: KnownCharacter) => {
    if (char.hsk_level !== undefined) return levels().includes(char.hsk_level);
    return extraWordsOnDevice().some((word) => word.characters.includes(char.character) && inPlan().has(word.id));
  };
  const query = createMemo(() => props.browse.query);
  const setQuery = (query: string) => update({ query, scroll: 0 });
  const browsing = createMemo(() => !selected() && !props.browse.choosingTopic);
  const source = createMemo(() => {
    if (!browsing()) return [];
    if (!topic()) return selectedWords().map(rowFor);
    return words().filter(groupFilter(practiceKey())).map(rowFor);
  });
  const dictionary = createMemo(() => {
    if (!browsing() || topic()) return [];
    return source().concat(searchCharacters('', characterStore.state.characters).map(rowFor));
  });
  const globalSearch = createMemo(() => !!query().trim() && !topic());
  const results = createMemo(() => {
    const shortcuts = new Map<string, FoundRow>();
    if (!globalSearch()) return { rows: rankBy(source(), query(), (row) => row.key), shortcuts };
    const matches = rankBy(dictionary(), query(), (row) => row.key,
      (row) => row.kind === 'word' || charInPlan(row.char));
    // Keep the character if its reading or meaning matched but its word didn't.
    for (const row of matches) {
      if (row.kind === 'word' && indexRowFor(row.word.simplified) && !shortcuts.has(row.word.simplified)) {
        shortcuts.set(row.word.simplified, row);
      }
    }
    return { rows: matches.filter((row) => row.kind === 'word' || !shortcuts.has(row.char.character)), shortcuts };
  });
  const sublists = createMemo(() => (browsing() && topic() ? sublistsOf(topic()) : []));
  /** The lists inside this one come first, like folders. A search looks only at words. */
  const rows = createMemo((): Row[] => query().trim() ? results().rows
    : [...sublists().map((list) => ({ kind: 'list' as const, list })), ...results().rows]);
  const plural = (n: number) => (n === 1 ? '1 palabra' : `${n} palabras`);
  /**
   * "3 palabras en HSK 1 y 2 caracteres del diccionario": characters are counted apart so the word
   * count still means words. Buscar says where it looked, words in the plan and characters everywhere.
   */
  const resultCount = createMemo(() => {
    const found = results().rows;
    const chars = found.filter((row) => row.kind === 'char').length;
    const words = plural(found.length - chars) + (topic() ? '' : ` en ${vocabularyStore.listLabel()}`);
    return chars ? `${words} y ${chars === 1 ? '1 carácter' : `${chars} caracteres`} del diccionario` : words;
  });
  const noCounts = () => ({ total: 0, recalled: 0, met: 0 });
  const count = (counts: ReturnType<typeof noCounts>, word: VocabularyEntry) => {
    const itemId = wordItemId(word.id);
    counts.total++;
    if (store.status(itemId) !== 'new' || store.met(itemId)) counts.met++;
    if (isWordRecalled(itemId, store)) counts.recalled++;
  };
  const countsFor = (entries: VocabularyEntry[]): TopicCounts => {
    const counts = noCounts();
    for (const word of entries) count(counts, word);
    return counts;
  };
  const counts = createMemo(() => countsFor(source().flatMap(row => row.kind === 'word' ? [row.word] : [])));
  /** Every topic and level at once, reading each word a single time. */
  const topicCounts = createMemo(() => {
    const result = new Map<string, ReturnType<typeof noCounts>>();
    if (!choosingTopic()) return result;
    const holders = new Map<string, string[]>();
    for (const group of currentTopics()) {
      if (group.kind === 'collection') continue;
      for (const member of topicMembers(currentTopics(), group.id)) holders.set(member, [...(holders.get(member) ?? []), group.id]);
    }
    for (const word of words()) {
      for (const id of new Set(['level-' + (word.level ?? 0), ...word.topicIds.flatMap(id => holders.get(id) ?? [])])) {
        const counts = result.get(id) ?? noCounts();
        count(counts, word);
        result.set(id, counts);
      }
    }
    return result;
  });
  const listCounts = createMemo(() => {
    const lists = choosingTopic() ? [...currentTopics().filter(t => t.kind === 'collection'), ...personalLists.lists()] : sublists();
    return new Map(lists.map(list => [list.id, countsFor(words().filter(groupFilter(list.id)))]));
  });
  const countsOf = (id: string): TopicCounts =>
    listCounts().get(id) ?? topicCounts().get(id) ?? noCounts();
  /** What the next round holds, said before the tap. */
  const plan = createMemo(() => {
    const preview = topic() ? store.previewPlan('topic', { kind: 'topics', topicIds: chosenTopics() }) : undefined;
    return {
      unseen: preview?.round?.unseen ?? 0,
      free: preview?.round?.free ?? 0,
      words: new Set(preview?.cards.map(card => card.itemId)).size,
    };
  });
  const meaningDetail = () => {
    const { unseen, words } = plan();
    const total = counts().total;
    return unseen && unseen < total ? `${unseen} de ${total} por ver` : plural(words);
  };
  const writable = createMemo(() => (topic() && browsing() ? groupCharacters(practiceKey()) : { study: [], outsideHsk: [] }));
  const showsCharacters = () => !!props.browse.characters && writable().study.length > 0;
  const outsideNote = () => {
    const chars = writable().outsideHsk;
    return chars.length ? `${chars.join(', ')} no ${chars.length === 1 ? 'está' : 'están'} en HSK. Puedes ver sus trazos desde la palabra.` : undefined;
  };
  /** A short lesson is read at a glance. Filters and search would only push its words down. */
  const searchable = createMemo(() => !topic() || !!filter().length || !!query() || words().filter(groupFilter(topic())).length >= SEARCHABLE);
  const characters = createMemo(() => {
    const total = writable().study.length;
    return { total, left: total ? store.previewPlan('strokes', { kind: 'topics', topicIds: [practiceKey()] })?.writing?.unwritten ?? total : 0 };
  });
  const writtenLine = () => {
    const { total, left } = characters();
    return left < total ? ` · ${total - left} de ${total} ${total === 1 ? 'carácter escrito' : 'caracteres escritos'}` : '';
  };
  const writingDetail = () => {
    const { total, left } = characters();
    const all = total === 1 ? '1 carácter' : `${total} caracteres`;
    return left === 0 || left === total ? all : `${left} por escribir`;
  };
  const statusOf = (id: string): StudyStatus => {
    const status = studyStatusOf(store.status(wordItemId(id)));
    return status !== 'mastered' && isWordRecalled(wordItemId(id), store) ? 'recalled' : status;
  };
  const newPerDay = () => store.settings().newPerDay['word-meaning'];
  const canLearnNew = () => store.newBudget('more-words').left > 0;
  const topicTitle = (id: string) => groupTitle(id) ?? id;
  /** Subtopic or sublist → its visible parent; anything else → Temas list. */
  const back = () => {
    if (selected()) return props.onSelect(undefined);
    const parent = parentOf(topic())?.id;
    if (parent) {
      return props.onBack({ ...props.browse, topic: parent, query: '', scroll: 0 });
    }
    // Without the index behind, it opens where this group is listed.
    props.onBack({ topic: '', filter: [], query: '', choosingTopic: true, scroll: 0, pane: paneOf(props.browse.topic) });
  };

  const setFilter = (filter: number[]) => update({ filter, scroll: 0 });
  const toggleLevel = (n: number) => setFilter(filter().includes(n)
    ? filter().filter(v => v !== n) : [...filter(), n].sort());
  let list: HTMLDivElement | undefined;
  const [pageSize, setPageSize] = createSignal(Math.ceil(window.innerHeight / ROW_HEIGHT));
  const first = createMemo(() => Math.max(0, Math.floor(props.browse.scroll / ROW_HEIGHT) - OVERSCAN));
  const visible = createMemo(() => rows().slice(first(), first() + pageSize() + 2 * OVERSCAN));
  const restoreScroll = (element: HTMLDivElement) => {
    list = element;
    const observer = new ResizeObserver(() => setPageSize(Math.ceil(element.clientHeight / ROW_HEIGHT)));
    observer.observe(element);
    onCleanup(() => {
      observer.disconnect();
      if (list === element) list = undefined;
    });
    createEffect(() => {
      const scroll = props.browse.scroll;
      const height = rows().length * ROW_HEIGHT;
      if (element.scrollTop !== scroll && scroll <= height) {
        queueMicrotask(() => { if (list === element && props.browse.scroll === scroll) element.scrollTop = scroll; });
      }
    });
  };

  return (
    <div class="screen">
      {/* Temas and Buscar have the bottom menu, which says where you are and leads out, so they need no top bar. */}
      <Show when={selected() || props.browse.topic} fallback={<h1 class="sr-only">{props.browse.choosingTopic ? 'Temas' : 'Buscar'}</h1>}>
        <div class="animate-rise">
          <TopBar
            title={selected() ? 'Palabra' : topicTitle(props.browse.topic)}
            subtitle={!selected() && groupPath(topic()) ? `En ${groupPath(topic())}` : undefined}
            onBack={back}
            backLabel="Volver"
          />
        </div>
      </Show>
      <Show when={loading() && props.browse.choosingTopic}><p role="status" class="text-sm text-ink-soft">Cargando catálogo…</p></Show>
      <Show when={loadError() && needsCatalog()}><button class="text-sm text-seal min-h-11" onClick={loadCatalog}>Faltan niveles. Reintentar descarga</button></Show>
      <Show when={picking()} keyed>{word => <ListPicker word={word} close={() => showPanel()} />}</Show>
      <Show when={selected()} fallback={
        <Show when={!props.browse.choosingTopic} fallback={
          <ExplorerGroups browse={props.browse} onBrowse={update} counts={countsOf}
            open={key => {
              const browse = groupScreen(key)?.browse;
              if (browse) update(browse);
            }}
            onSearchWords={query => update({ topic: '', filter: [], choosingTopic: false, scroll: 0, query })} />
        }>
          <Show when={themeSubtopics().length}>
            <div ref={element => revealSelection(element, topic)} class="mt-3 flex shrink-0 gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Subtemas">
              <button
                type="button"
                class="h-11 shrink-0 rounded-tile border-2 px-3 text-sm"
                classList={{
                  'border-ink bg-ink text-paper': activeTopic()?.kind === 'theme',
                  'border-line bg-surface text-ink-soft': activeTopic()?.kind !== 'theme',
                }}
                aria-pressed={activeTopic()?.kind === 'theme'}
                onClick={() => {
                  const themeId = activeTopic()?.kind === 'subtopic' ? activeTopic()!.parentId! : activeTopic()!.id;
                  update({ topic: themeId, scroll: 0, query: '' });
                }}
              >
                Todas
              </button>
              <For each={themeSubtopics()}>{(sub) => (
                <button
                  type="button"
                  class="h-11 shrink-0 rounded-tile border-2 px-3 text-sm"
                  classList={{
                    'border-ink bg-ink text-paper': props.browse.topic === sub.id,
                    'border-line bg-surface text-ink-soft': props.browse.topic !== sub.id,
                  }}
                  aria-pressed={topic() === sub.id}
                  onClick={() => update({ topic: sub.id, scroll: 0, query: '' })}
                >
                  {sub.title}
                </button>
              )}</For>
            </div>
          </Show>
          <Show when={characters().total > 0}>
            <SegmentedPicker class="mt-2 shrink-0" label="Qué ver" options={[{ value: 'palabras', label: 'Palabras' }, { value: 'caracteres', label: 'Caracteres' }]}
              value={showsCharacters() ? 'caracteres' : 'palabras'} onChange={value => update({ characters: value === 'caracteres' || undefined, query: '', scroll: 0 })} />
          </Show>
          <Show when={topic() && !topic().startsWith('level-') && searchable()}>
            <div ref={element => revealSelection(element, () => filter().join())} role="group" aria-label="Filtrar por nivel" class="mt-2 flex shrink-0 gap-1 overflow-x-auto no-scrollbar">
              <button class="btn-ghost h-11 shrink-0 px-3 text-sm" classList={{'bg-line': !filter().length}} aria-pressed={!filter().length} onClick={() => setFilter([])}>Todos</button>
              <button class="btn-ghost h-11 shrink-0 px-3 text-sm" disabled={!levels().length}
                classList={{ 'bg-line': myLevels() }} aria-pressed={myLevels()} onClick={() => setFilter([...levels()])}>Mis niveles</button>
              <For each={extraWordsOnDevice().length ? [...vocabularyLevels,0] : vocabularyLevels}>{n =>
                <button class="h-11 shrink-0 rounded-tile border border-line px-3 text-sm" classList={{'bg-ink text-paper': filter().includes(n)}}
                  aria-pressed={filter().includes(n)} onClick={() => toggleLevel(n)}>{n ? 'HSK ' + n : 'Extra'}</button>
              }</For>
            </div>
          </Show>
          <Show when={!showsCharacters()} fallback={
            <CharacterGrid groups={[{ characters: writable().study }]} onWrite={props.onStrokes} onOpen={setCharOpen} note={outsideNote()} />
          }>
          {/* Only Buscar takes the focus. In a topic the keyboard would cover the words. */}
          <Show when={searchable()}><SearchField class="mt-3 animate-rise [animation-delay:90ms]" label="Buscar palabra, pinyin o significado" placeholder="Palabra, pinyin o significado"
            value={query()} onInput={setQuery} autofocus={!props.browse.topic} /></Show>
          <Show
            when={chosenTopics().length > 0}
            fallback={<p class="mt-3 text-xs text-ink-faint tabular-nums animate-rise [animation-delay:120ms]">{resultCount()}</p>}
          >
            <div class="mt-3 animate-rise [animation-delay:120ms]">
              <p class="text-xs text-ink-soft tabular-nums">
                {props.browse.query.trim() ? `${resultCount()} · ` : ''}
                {topicCountsLine(counts())}
                {writtenLine()}
              </p>
              <TopicBar counts={counts()} class="mt-1.5" />
            </div>
          </Show>
          <div ref={restoreScroll} role="region" aria-label="Resultados" onScroll={(e) => update({ scroll: e.currentTarget.scrollTop })} class="mt-1 min-h-0 flex-1 overflow-y-auto no-scrollbar [overflow-anchor:none]">
            <div class="grid grid-cols-1 content-start" style={{
              'grid-auto-rows': `${ROW_HEIGHT}px`,
              height: `${rows().length * ROW_HEIGHT}px`,
              'padding-top': `${first() * ROW_HEIGHT}px`,
            }}>
              <For each={visible()} fallback={
                <div class="mt-6 text-center">
                  <p class="text-sm font-medium text-ink">{topic() === FAVORITES && !query() && !filter().length ? 'Abre una palabra, toca Guardar en una lista y marca Favoritas.' : chosenTopics().length ? 'Ninguna palabra coincide.' : 'Ninguna palabra ni carácter coincide.'}</p>
                  <p class="mt-1 text-sm text-ink-soft">
                    {chosenTopics().length ? 'Prueba con otros filtros o busca fuera de esta lista.' : 'Revisa la ortografía o prueba con pinyin sin tonos.'}
                  </p>
                  <Show when={chosenTopics().length}>
                    <button type="button" class="btn-quiet mt-3 h-11 px-4 text-sm" onClick={() => update({ topic: '', filter: [], scroll: 0 })}>Buscar en mi plan</button>
                  </Show>
                </div>
              }>{(row) => {
                if (row.kind === 'list') return (
                  <div class="border-b border-line">
                    <GroupRow group={row.list} counts={countsOf(row.list.id)}
                      onOpen={() => update({ topic: row.list.id, filter: [], scroll: 0, query: '' })} />
                  </div>
                );
                if (row.kind === 'word') {
                  const word = row.word;
                  const levelLabel = word.level ? `HSK ${word.level}` : 'Extra';
                  return (
                    <div class="flex items-center border-b border-line/80">
                      <ResultRow
                        class="h-full min-w-0 flex-1"
                        hanzi={word.simplified}
                        pinyin={word.pinyin}
                        meaning={leadSense(word.senses)}
                        badge={topic().startsWith('level-') ? undefined : levelLabel}
                        outsidePlan={!inPlan().has(word.id)}
                        status={statusOf(word.id)}
                        label={`${word.simplified}, ${formatPinyinWord(word.pinyin)}, ${leadSense(word.senses)}, ${levelLabel}, ${statusWord(statusOf(word.id), true)}${inPlan().has(word.id) ? '' : ', fuera de tus niveles'}`}
                        onClick={() => props.onSelect(word.id)}
                      />
                      <Show when={results().shortcuts.get(word.simplified) === row}>
                        <button type="button" class="btn-ghost ml-1 h-11 w-11" aria-label={`Ver el carácter ${word.simplified}`} onClick={() => setCharOpen(word.simplified)}>
                          <Icon name="brush" size={18} />
                        </button>
                      </Show>
                    </div>
                  );
                }
                // A character opens its detail sheet over the list, so the search stays where it was.
                const char = row.char;
                const meaning = mainMeaning(char);
                const detail = char.hsk_level ? '' : char.definition.split('; ').slice(1).join(' · ');
                const status = char.hsk_level !== undefined ? charStatus(char.character) : undefined;
                const levelLabel = char.hsk_level !== undefined ? `HSK ${char.hsk_level}` : 'Diccionario';
                return (
                  <ResultRow
                    class="border-b border-line/80"
                    hanzi={char.character}
                    pinyin={char.pinyin}
                    meaning={meaning}
                    badge={levelLabel}
                    character
                    detail={detail || 'Carácter'}
                    outsidePlan={!charInPlan(char)}
                    status={status}
                    label={`Carácter ${char.character}, ${char.pinyin}, ${meaning}, ${detail ? detail + ', ' : ''}${levelLabel}${status ? `, ${statusWord(status, false)}` : ''}`}
                    onClick={() => setCharOpen(char.character)}
                  />
                );
              }}</For>
            </div>
          </div>
          </Show>
          <Show when={chosenTopics().length > 0 && counts().total > 0}>
            <div class="mt-3 grid shrink-0 auto-cols-fr grid-flow-col gap-2">
              <Show when={!showsCharacters()}>
                <button type="button" class="btn-ink h-16 flex-col gap-0.5 px-2" disabled={plan().words === 0}
                  onClick={() => { rememberGroup(practiceKey()); props.onPractice(`topic:${practiceKey()}`); }}>
                  <span class="text-[0.9375rem] leading-tight">Practicar palabras</span>
                  <span class="text-xs font-normal leading-tight tabular-nums opacity-80">{meaningDetail()}</span>
                </button>
              </Show>
              <Show when={characters().total > 0}>
                <button type="button" class={`${showsCharacters() ? 'btn-ink' : 'btn-quiet'} h-16 flex-col gap-0.5 px-2`} onClick={() => { rememberGroup(practiceKey()); props.onWrite(practiceKey()); }}>
                  <span class="text-[0.9375rem] font-semibold leading-tight">Escribir<span class="max-[359px]:sr-only"> caracteres</span></span>
                  <span class="text-xs font-normal leading-tight tabular-nums opacity-80">{writingDetail()}</span>
                </button>
              </Show>
            </div>
            <Show when={plan().free && !showsCharacters()}>
              <p class="mt-1.5 text-center text-xs text-ink-soft">Hoy no caben más nuevas. {plan().free === 1 ? '1 sale' : `${plan().free} salen`} como práctica libre.</p>
            </Show>
          </Show>
        </Show>
      }>
        {(word) => {
          const forms = createHanziForms(() => word().simplified, () => word().traditional);
          const sounds = createMemo(() => wordSoundAlikes(word(), words(), findWord));
          /** Words shown in Palabras cercanas or Suena parecido stay out of the family below. */
          const shown = createMemo(() => new Set([...linkedIds(word(), findWord, words()), ...sounds().map((item) => item.word.id)]));
          const family = createMemo(() => familyByChar(word(), words(), 4, shown()));
          const single = () => word().characters.length === 1;
          return (
          <div class="min-h-0 flex-1 overflow-y-auto pb-4 pt-2 animate-rise [animation-delay:60ms]">
            <div class="sheet flex flex-col items-center px-5 py-4 text-center">
              <div class="grid w-full grid-cols-[2.75rem_1fr_2.75rem] items-center">
                <span class="justify-self-start"><StatusSeal state={isPending(word().id) ? 'due' : statusOf(word().id)} /></span>
                <p class="text-sm text-ink-soft">{word().level ? `HSK ${word().level}` : 'Extra'}</p>
                <SpeakButton
                  word
                  size="sm"
                  class="justify-self-end"
                  pinyin={word().pinyin}
                  hanzi={word().simplified}
                  onUnavailable={() => setAudioError(true)}
                />
              </div>
              {/* Each character opens its own detail: meaning, radical, strokes. */}
              <div class="flex w-full flex-1 items-center justify-center py-3 min-[400px]:py-6" lang={forms.lang()} role="group" aria-label={forms.text()}>
                <For each={word().characters}>{(char, index) => (
                  <button
                    type="button"
                    class="relative aspect-square min-w-0 flex-1 max-w-[min(15rem,28svh)] rounded-tile transition-transform duration-150 active:scale-[0.97] hover:bg-line/20"
                    onClick={() => setCharOpen(char)}
                    aria-label={`Ver el carácter ${forms.at(index())}${word().characters.length > 1 ? `, ${index() + 1} de ${word().characters.length}` : ''}`}
                  >
                    <RiceGrid class="absolute inset-0 h-full w-full" frame={false} />
                    <svg ref={forms.animate} viewBox="0 0 100 100" class="relative h-full w-full">
                      <text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="90" font-weight="400" fill="currentColor" font-family='"WenKai HSK", "Kaiti SC", STKaiti, KaiTi, serif'>{forms.at(index())}</text>
                    </svg>
                  </button>
                )}</For>
              </div>
              {/* The card is the word itself: glyphs and sound. What it means is right below. */}
              <Pinyin word text={word().pinyin} class="text-[1.75rem] font-medium" />
              <ScriptSwitch forms={forms} class="mt-1" />
            </div>
            {/* Every use, right under the card: the first one leads, as on the review cards. */}
            <WordSenses word={word()} class="mt-5" />
            <div class="mt-5 text-center">
              <Show when={audioError()}><p role="status" class="mb-2 text-sm text-seal">No se pudo reproducir el audio. Comprueba la voz china del dispositivo.</p></Show>
              <div class="flex items-center gap-2">
                {/* Past today's limit a new word is still one tap away, but it reads as the exception it is. */}
                <Show
                  when={inPlan().has(word().id) && isNew(word().id) && !canLearnNew()}
                  fallback={<button class="btn-ink min-h-14 flex-1 px-6" onClick={() => props.onPractice(word().id)}>{!inPlan().has(word().id) ? 'Practicar palabra' : isNew(word().id) ? 'Aprender palabra' : isPending(word().id) ? 'Repasar palabra' : 'Practicar palabra'}</button>}
                >
                  <button class="btn-quiet min-h-14 flex-1 px-6" onClick={() => props.onPractice(word().id)}>Aprender igualmente</button>
                </Show>
              </div>
              <Show when={inPlan().has(word().id) && isNew(word().id) && !canLearnNew()}>
                <p class="mt-2 text-xs text-ink-soft">Ya aprendiste las {newPerDay()} palabras nuevas de hoy. Esta iría por encima del límite.</p>
              </Show>
              {saveButton(word())}
              <Show when={!inPlan().has(word().id) || (!isNew(word().id) && !isPending(word().id))}><p class="mt-2 text-xs text-ink-soft">Práctica libre, sin cambiar la fecha de repaso.</p></Show>
            </div>
            <WordExample word={word()} onCharacter={setCharOpen} class="mt-6 border-t border-line pt-5" />
            <WordRelations word={word()} onOpenWord={props.onSelect} />
            <SoundAlike
              wide
              hint="Palabras que suenan casi igual. Al oírlas en una frase pueden confundirse."
              items={sounds().map((item): SoundAlikeItem => ({
                key: item.word.id,
                hanzi: item.word.simplified,
                pinyin: item.word.pinyin,
                gloss: leadSense(item.word.senses),
                match: item.match,
                level: item.level,
                onOpen: () => props.onSelect(item.word.id),
              }))}
            />
            {/* How the word is built. A one-character word is its own hero, so its row shows what the hero does not: radical and strokes. */}
            <section class="mt-6 border-t border-line pt-5 text-left" aria-label="Cómo se forma">
              <h3 class="eyebrow">{single() ? 'El carácter' : 'Cómo se forma'}</h3>
              <For each={family()}>{(block) => {
                const record = () => characterOrWordStub(block.char, characterStore.state.characters);
                const words = (
                  <ul class="grid grid-cols-2 gap-2" aria-label={`Otras palabras con ${block.char}`}>
                    <For each={block.words}>{(other) => (
                      <li classList={{ 'col-span-2': block.words.length === 1 }}>
                        <WordRef hanzi={other.simplified} pinyin={other.pinyin} gloss={leadSense(other.senses)} focus={block.char} row={block.words.length === 1} onOpen={() => props.onSelect(other.id)} />
                      </li>
                    )}</For>
                  </ul>
                );
                return (
                  <Show when={!single()} fallback={
                    <div class="mt-3">
                      <button
                        type="button"
                        class="tile flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-transform active:scale-[0.98]"
                        aria-label={`Ver el carácter ${block.char}: radical${record()?.radical && record()!.radical !== block.char ? ` ${record()!.radical}` : ''} y trazos`}
                        onClick={() => setCharOpen(block.char)}
                      >
                        <Show
                          when={record()?.radical && record()!.radical !== block.char ? record()!.radical : undefined}
                          fallback={<span lang="zh-CN" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-ink/5 font-hanzi text-[1.75rem] leading-none">{block.char}</span>}
                        >
                          {(radical) => <span lang="zh-CN" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-jade-soft/60 font-hanzi text-[1.75rem] leading-none text-jade">{radical()}</span>}
                        </Show>
                        <span class="min-w-0 flex-1">
                          <span class="block text-sm font-medium">Radical y trazos</span>
                          <span class="block truncate text-xs text-ink-soft">
                            <Show when={record()?.radical && record()!.radical !== block.char} fallback="Es un radical por sí mismo">
                              Radical {record()!.radical}{indexRowFor(record()!.radical) ? `, ${glossHead(indexRowFor(record()!.radical)!.gloss)}` : ''}
                            </Show>
                            <Show when={(record()?.stroke_count ?? 0) > 0}> · {record()!.stroke_count} trazos</Show>
                          </span>
                        </span>
                        <Icon name="next" size={16} class="shrink-0 text-ink-faint" />
                      </button>
                      <Show when={block.words.length > 0}>
                        <p class="mt-4 text-xs font-medium text-ink-soft">Palabras con <span lang="zh-CN" class="font-hanzi text-sm">{block.char}</span></p>
                        <div class="mt-1.5">{words}</div>
                      </Show>
                    </div>
                  }>
                    <div class="mt-3">
                      <button
                        type="button"
                        class="flex min-h-14 w-full items-center gap-3 rounded-tile py-2 text-left active:bg-ink/5"
                        aria-label={record() ? `Ver el carácter ${block.char}, ${record()!.pinyin}, ${mainMeaning(record()!)}. Radical y trazos` : `Ver el carácter ${block.char}`}
                        onClick={() => setCharOpen(block.char)}
                      >
                        <span lang="zh-CN" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-ink/5 font-hanzi text-[1.75rem] leading-none">{block.char}</span>
                        <span class="min-w-0 flex-1">
                          <Show when={record()}>{(known) => (
                            <>
                              <Pinyin text={known().pinyin} class="block text-sm" />
                              <span class="block truncate text-xs text-ink-soft first-letter:uppercase">{glossHead(mainMeaning(known()))}</span>
                            </>
                          )}</Show>
                        </span>
                        <Icon name="next" size={16} class="shrink-0 text-ink-faint" />
                      </button>
                      <Show when={block.words.length > 0}><div class="ml-[1.375rem] mt-1 border-l-2 border-line pl-[1.125rem]">{words}</div></Show>
                    </div>
                  </Show>
                );
              }}</For>
            </section>
          </div>
          );
        }}
      </Show>
      <Show when={openRecord()}>
        {(record) => (
          <CharacterDetailSheet
            character={record()}
            currentWord={selected()}
            onOpenCharacter={setCharOpen}
            status={charStatus(record().character)}
            onStrokes={() => {
              const char = record().character;
              setLocalPanel(undefined);
              props.onStrokes(char);
            }}
            onOpenWord={(id) => {
              if (id === props.wordId) return setCharOpen(undefined);
              setLocalPanel(undefined);
              props.onSelect(id);
            }}
            onClose={() => setCharOpen(undefined)}
          />
        )}
      </Show>
    </div>
  );
};
export default Vocabulario;
