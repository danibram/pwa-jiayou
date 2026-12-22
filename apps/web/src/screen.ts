import { isRecord } from './utils/parse';

export type StrokeFocus =
  | { kind: 'level' }
  | { kind: 'character'; char: string }
  /** A list, level or topic, by its practice key: `practicouno`, `comida~23`. */
  | { kind: 'group'; key: string };

/** The three parts of the Temas index. */
export type ExplorerPane = 'temas' | 'listas' | 'hsk';
const isPane = (value: unknown): value is ExplorerPane => value === 'temas' || value === 'listas' || value === 'hsk';

export interface VocabularyBrowseState {
  query: string;
  topic: string;
  scroll: number;
  choosingTopic: boolean;
  filter?: number[];
  /** In the Temas index, the part on screen and the group opened in place. */
  pane?: ExplorerPane;
  expanded?: string;
}

export type VocabularyPanel = { kind: 'character' | 'lists'; id: string };

export const initialBrowse = (choosingTopic = false, topic = ''): VocabularyBrowseState =>
  ({ topic, choosingTopic, scroll: 0, query: '' });

export type VocabularyScreen = {
  page: 'vocabulario';
  topic?: boolean;
  wordId?: string;
  returnTo?: 'home';
  browse?: VocabularyBrowseState;
  panel?: VocabularyPanel;
};

export type Screen =
  | { page: 'home' }
  | VocabularyScreen
  | { page: 'vocabulary-review'; resume: boolean; practiceId?: string }
  | { page: 'progreso' }
  | { page: 'acerca' }
  | { page: 'opciones' }
  | { page: 'trazos'; focus: StrokeFocus; from: Screen };

export type HomeTarget =
  | { page: 'vocabulario'; wordId: string }
  | { page: 'vocabulary-review'; resume: boolean; practiceId?: string }
  | { page: 'progreso' }
  | { page: 'acerca' }
  | { page: 'opciones' };

export const homeScreen = { page: 'home' } satisfies Screen;

/** The bottom menu. Trazos opens a session, which covers the menu, so it is never the active one. */
export type Section = 'hoy' | 'temas' | 'trazos' | 'buscar';

/** The section a screen is the front page of. Words, topics, sessions and settings have none and hide the menu. */
export const sectionOf = (screen: Screen): Section | undefined => {
  if (screen.page === 'home') return 'hoy';
  if (screen.page !== 'vocabulario' || screen.wordId) return undefined;
  const browse = screen.browse ?? initialBrowse(screen.topic);
  if (browse.choosingTopic) return 'temas';
  return browse.topic ? undefined : 'buscar';
};

/** The page of a group, from its practice key. */
export const groupScreen = (key: string): VocabularyScreen | undefined => {
  const [topic, levels = ''] = key.split('~');
  if (!/^[a-z0-9-]+$/.test(topic) || !/^[0-6]*$/.test(levels)) return undefined;
  return { page: 'vocabulario', browse: { ...initialBrowse(false, topic), filter: Array.from(levels, Number) } };
};

const parseFocus = (value: Record<string, unknown>): StrokeFocus | undefined => {
  if (isRecord(value.focus)) {
    const focus = value.focus;
    if (focus.kind === 'level') return { kind: 'level' };
    if (focus.kind === 'character' && typeof focus.char === 'string') return { kind: 'character', char: focus.char };
    if (focus.kind === 'group' && typeof focus.key === 'string') return { kind: 'group', key: focus.key };
    return undefined;
  }
  if (value.char !== undefined && typeof value.char !== 'string') return undefined;
  if (typeof value.char === 'string') return { kind: 'character', char: value.char };
  return { kind: 'level' };
};

/** History state is untrusted. Returns a screen built from checked fields. */
export const parseScreen = (value: unknown): Screen | undefined => {
  if (!isRecord(value)) return undefined;
  if (value.page === 'home' || value.page === 'progreso' || value.page === 'acerca' || value.page === 'opciones') {
    return { page: value.page };
  }
  if (value.page === 'vocabulario') {
    const screen: VocabularyScreen = { page: 'vocabulario', topic: value.topic === true };
    if (typeof value.wordId === 'string') screen.wordId = value.wordId;
    if (value.returnTo === 'home') screen.returnTo = 'home';
    const { browse, panel } = value;
    if (isRecord(browse) && typeof browse.topic === 'string' && typeof browse.query === 'string' &&
        typeof browse.scroll === 'number' && Number.isFinite(browse.scroll) && browse.scroll >= 0) {
      screen.browse = {
        topic: browse.topic, query: browse.query, scroll: browse.scroll,
        choosingTopic: !browse.topic && browse.choosingTopic === true,
      };
      if (isPane(browse.pane)) screen.browse.pane = browse.pane;
      if (typeof browse.expanded === 'string') screen.browse.expanded = browse.expanded;
      if (Array.isArray(browse.filter)) {
        screen.browse.filter = [...new Set<number>(browse.filter.filter(n => Number.isInteger(n) && n >= 0 && n <= 6))];
      }
    }
    if (isRecord(panel) && (panel.kind === 'character' || panel.kind === 'lists') && typeof panel.id === 'string') {
      screen.panel = { kind: panel.kind, id: panel.id };
    }
    return screen;
  }
  if (value.page === 'vocabulary-review') return { page: 'vocabulary-review', resume: true, ...(typeof value.practiceId === 'string' ? { practiceId: value.practiceId } : {}) };
  if (value.page === 'trazos') {
    if (!isRecord(value.from) || value.from.page === 'trazos') return undefined;
    const from = parseScreen(value.from);
    const focus = parseFocus(value);
    if (!from || !focus) return undefined;
    return { page: 'trazos', focus, from };
  }
  return undefined;
};

export const trazosScreen = (screen: Screen) => (screen.page === 'trazos' ? screen : undefined);
