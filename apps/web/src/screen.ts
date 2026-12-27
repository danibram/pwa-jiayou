import type { HskLevel } from './types';
import { isHskLevel, isRecord } from './utils/parse';

export type StrokeFocus =
  | { kind: 'level' }
  | { kind: 'character'; char: string }
  /** A list, level or topic, by its practice key: `practicouno`, `comida~23`. */
  | { kind: 'group'; key: string };

/** A writing session for characters the learner recently missed. */
export const WEAK_CHARACTERS = 'te-cuestan';

/** The two parts of the Temas index. The HSK levels are on the river. */
export type ExplorerPane = 'temas' | 'listas';
const isPane = (value: unknown): value is ExplorerPane => value === 'temas' || value === 'listas';

/** The parts of Opciones with a page of their own. */
export type OptionsSection = 'cuenta' | 'voz' | 'sin-internet' | 'copia';
export const isOptionsSection = (value: unknown): value is OptionsSection => value === 'cuenta' || value === 'voz' || value === 'sin-internet' || value === 'copia';

export interface VocabularyBrowseState {
  query: string;
  topic: string;
  scroll: number;
  choosingTopic: boolean;
  filter?: number[];
  /** In the Temas index, the part on screen and the group opened in place. */
  pane?: ExplorerPane;
  expanded?: string;
  /** A group shows its words or, with this, its characters. */
  characters?: boolean;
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

export const characterFilters = ['all', 'ear', 'memory', 'mastered', 'weak'] as const;
export type CharacterFilter = typeof characterFilters[number];
export type CharacterScreen = { page: 'caracteres'; filter?: CharacterFilter; level?: HskLevel };

export type Screen =
  /** With a water, the map looks closely at that HSK level. */
  | { page: 'home'; water?: HskLevel }
  | VocabularyScreen
  | { page: 'vocabulary-review'; resume: boolean; practiceId?: string }
  | { page: 'progreso'; figures?: true; level?: HskLevel }
  | { page: 'acerca' }
  | { page: 'opciones'; section?: OptionsSection }
  | CharacterScreen
  | { page: 'trazos'; focus: StrokeFocus; from: Screen };

export type HomeTarget =
  | { page: 'home'; water: HskLevel }
  | Extract<Screen, { page: 'trazos' }>
  | VocabularyScreen
  | { page: 'vocabulary-review'; resume: boolean; practiceId?: string }
  | { page: 'progreso'; figures?: true; level?: HskLevel }
  | { page: 'acerca' }
  | CharacterScreen
  | { page: 'opciones'; section?: OptionsSection };

export const homeScreen = { page: 'home' } satisfies Screen;
/** The front page itself, not the close view of one water over it. */
export const isFrontPage = (screen: Screen) => screen.page === 'home' && !screen.water;

/** The bottom menu. */
export type Section = 'hoy' | 'temas' | 'caracteres' | 'buscar';

/** The section a screen is the front page of. Words, topics, sessions and settings have none and hide the menu. */
export const sectionOf = (screen: Screen): Section | undefined => {
  if (isFrontPage(screen)) return 'hoy';
  if (screen.page === 'caracteres') return 'caracteres';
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
  if (value.page === 'home') return isHskLevel(value.water) ? { page: 'home', water: value.water } : homeScreen;
  if (value.page === 'progreso') return {
    page: 'progreso',
    ...(value.figures === true ? { figures: true } : {}),
    ...(isHskLevel(value.level) ? { level: value.level } : {}),
  };
  if (value.page === 'acerca') return { page: value.page };
  if (value.page === 'opciones') return { page: 'opciones', ...(isOptionsSection(value.section) ? { section: value.section } : {}) };
  if (value.page === 'caracteres') {
    const filter = value.weak === true ? 'weak' : characterFilters.find(key => key === value.filter);
    return { page: 'caracteres', ...(filter && { filter }), ...(isHskLevel(value.level) && { level: value.level }) };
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
      if (browse.characters === true) screen.browse.characters = true;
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
