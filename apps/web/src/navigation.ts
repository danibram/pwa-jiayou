/**
 * Screen <-> URL. `Screen` stays the source of truth; the URL is a readable, shareable view of it.
 *
 *   /                          home
 *   /temas                     topic and list picker
 *   /temas/<group>             topic, subtopic or list
 *   /palabras                  word list
 *   /palabras/<wordId>         word detail
 *   /repaso                    today's word review
 *   /repaso/<practiceId>       a practice session (word id, `topic:<id>` or Home's `__all__`-style ids)
 *   /trazos                    strokes for the level
 *   /trazos/<char>             strokes for one character
 *   /trazos?tema=<key>         writing the characters of a topic, level or list, with its level filter
 *   /caracteres                character study by ear and in writing
 *   /opciones/<part>           settings, or one part of them: cuenta, voz, sin-internet, copia
 *   /progreso                  garden progress
 *   /progreso/cifras           learning report
 *   /mis-palabras, /acerca
 *
 * Only what a shared link or a fresh tab can honour goes in the URL. These fields stay out:
 * - `from` on trazos is the screen behind it. It is recursive and private to this tab; a link goes back to Home,
 *   or to the group when it writes one.
 * - `returnTo` on a word is the same idea; without it the word goes back to the list.
 * - Search text, scroll, level filters and open panels belong to the history entry.
 * - `resume`: a review in the URL always means "continue the saved session". The caller checks that one exists.
 * So `urlToScreen(screenToUrl(s))` gives back `s` without those fields. History state still keeps them
 * for back and reload within the same tab.
 */
import { groupScreen, homeScreen, initialBrowse, isOptionsSection, HSK_CHARACTERS, OTHER_CHARACTERS, WEAK_CHARACTERS, type Screen, type StrokeFocus } from './screen';

const base = () => import.meta.env.BASE_URL;

const path = (...segments: string[]) => base() + segments.map(encodeURIComponent).join('/');

export const screenToUrl = (screen: Screen): string => {
  switch (screen.page) {
    case 'home': return base();
    case 'vocabulario':
      if (screen.wordId) return path('palabras', screen.wordId);
      if (screen.browse?.topic) return path('temas', screen.browse.topic);
      return (screen.browse?.choosingTopic ?? screen.topic) ? path('temas') : path('palabras');
    case 'vocabulary-review': return screen.practiceId ? path('repaso', screen.practiceId) : path('repaso');
    case 'trazos': {
      const { focus } = screen;
      if (focus.kind === 'level') return path('trazos');
      if (focus.kind === 'group') return `${path('trazos')}?tema=${encodeURIComponent(focus.key)}`;
      return path('trazos', focus.char);
    }
    case 'opciones': return screen.section ? path('opciones', screen.section) : path('opciones');
    case 'progreso': return screen.figures ? path('progreso', 'cifras') : path('progreso');
    default: return path(screen.page);
  }
};

const decode = (segments: string[]) => {
  try {
    return segments.map(decodeURIComponent);
  } catch {
    return undefined;
  }
};

/** URLs are typed or shared by people. Anything that does not match a route returns undefined. */
export const urlToScreen = (url: URL | string): Screen | undefined => {
  const parsed = typeof url === 'string' ? new URL(url, 'http://localhost') : url;
  if (!parsed.pathname.startsWith(base())) return undefined;
  const segments = decode(parsed.pathname.slice(base().length).split('/').filter(Boolean));
  if (!segments) return undefined;
  const [page, id, ...rest] = segments;
  if (rest.length > 0) return undefined;
  switch (page) {
    case undefined: return homeScreen;
    case 'temas':
      if (id && !/^[a-z0-9-]+$/.test(id)) return undefined;
      return id ? { page: 'vocabulario', browse: initialBrowse(false, id) } : { page: 'vocabulario', topic: true };
    case 'palabras': return id ? { page: 'vocabulario', wordId: id } : { page: 'vocabulario' };
    case 'repaso': return { page: 'vocabulary-review', resume: true, ...(id ? { practiceId: id } : {}) };
    case 'trazos': {
      const key = parsed.searchParams.get('tema');
      if (!id && key) {
        const from: Screen | undefined = key === WEAK_CHARACTERS ? { page: 'caracteres', filter: 'weak' }
          : key === OTHER_CHARACTERS || key === HSK_CHARACTERS ? { page: 'caracteres', level: key } : groupScreen(key);
        return from && { page: 'trazos', focus: { kind: 'group', key }, from };
      }
      const focus: StrokeFocus = id ? { kind: 'character', char: id } : { kind: 'level' };
      return { page: 'trazos', focus, from: homeScreen };
    }
    case 'opciones':
      if (!id) return { page: 'opciones' };
      return isOptionsSection(id) ? { page: 'opciones', section: id } : undefined;
    case 'progreso': return id === 'cifras' ? { page, figures: true } : id ? undefined : { page };
    case 'caracteres':
    case 'acerca':
      return id ? undefined : { page };
    default: return undefined;
  }
};
