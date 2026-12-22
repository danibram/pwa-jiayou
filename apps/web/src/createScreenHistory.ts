import { createSignal, onCleanup, onMount } from 'solid-js';
import { screenToUrl, urlToScreen } from './navigation';
import { groupScreen, homeScreen, parseScreen, type Screen } from './screen';

/**
 * A review in the URL or in history continues its stored session when the learning store still has
 * one for that mode and scope; otherwise the page plans a new one. Either way nothing is lost.
 */
const reviewOrFallback = (screen: Screen): Screen =>
  screen.page === 'vocabulary-review' ? { ...screen, resume: true } : screen;

// Opening a saved practice URL also restores the group for browser Back.
export function practiceOrigin(practiceId?: string): Screen {
  if (!practiceId || practiceId.startsWith('__')) return homeScreen;
  if (!practiceId.startsWith('topic:')) return { page: 'vocabulario', wordId: practiceId };
  return groupScreen(practiceId.slice('topic:'.length).split(',')[0]) ?? { page: 'vocabulario', topic: true };
}

const readDepth = (state: { depth?: unknown; previous?: unknown }) => {
  const { depth } = state;
  if (typeof depth === 'number' && Number.isInteger(depth) && depth > 0) return depth;
  // Entries saved before `depth` existed still say when Home is right below.
  return state.previous === 'home' ? 1 : undefined;
};

/**
 * A reload keeps history.state and the URL, so the saved screen wins when both agree: it still knows
 * `from` and `returnTo`. A typed or shared URL arrives without state and is read from the path alone.
 */
const startScreen = () => {
  const fromUrl = urlToScreen(location.href);
  const saved = history.state?.jiayou ? parseScreen(history.state.screen) : undefined;
  if (saved && fromUrl && screenToUrl(saved) === screenToUrl(fromUrl)) {
    return { screen: reviewOrFallback(saved), previous: history.state.previous, below: history.state.below, depth: readDepth(history.state) };
  }
  return { screen: reviewOrFallback(fromUrl ?? homeScreen), previous: undefined, below: undefined, depth: undefined };
};

/** Keeps the browser history and URL in step with the screen. Call it from the app setup. */
export function createScreenHistory() {
  const start = startScreen();
  const [screen, setScreen] = createSignal<Screen>(start.screen);
  let previous: Screen['page'] | undefined = start.previous;
  /** The URL of the entry under this one, which tells one topic from another. */
  let below: string | undefined = start.below;
  /** Entries between this one and the Home below it. Undefined when a link opened the app elsewhere. */
  let depth: number | undefined = start.screen.page === 'home' ? 0 : start.depth;
  /** The screen that takes the place of the entry a jump back lands on. */
  let landing: Screen | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let returning = false;

  const entry = () => ({ jiayou: true, screen: screen(), previous, below, depth });
  const cancelSave = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const save = () => {
    cancelSave();
    history.replaceState(entry(), '', screenToUrl(screen()));
  };
  const push = (next: Screen) => {
    if (returning) return;
    if (timer !== undefined) save();
    previous = screen().page;
    below = screenToUrl(screen());
    depth = next.page === 'home' ? 0 : depth === undefined ? undefined : depth + 1;
    setScreen(next);
    history.pushState(entry(), '', screenToUrl(next));
  };
  const replace = (next: Screen, defer = false) => {
    if (returning) return;
    if (next.page === 'home') depth = 0;
    else if (depth === 0) depth = undefined;
    setScreen(next);
    // Browsers throttle history writes during continuous scrolling and typing.
    if (defer) {
      cancelSave();
      timer = setTimeout(save, 350);
    } else save();
  };
  const back = (fallback: Screen) => {
    if (returning) return;
    if (previous !== fallback.page) return replace(fallback);
    if (timer !== undefined) save();
    returning = true;
    history.back();
  };
  /** Browsers drop old entries. A jump past the first one never fires popstate and would block navigation. */
  const canJump = (steps: number) => steps < history.length;
  const jump = (steps: number, next?: Screen) => {
    if (timer !== undefined) save();
    returning = true;
    landing = next;
    history.go(-steps);
  };
  const goHome = () => {
    if (returning) return;
    if (depth && canJump(depth)) jump(depth);
    else replace(homeScreen);
  };
  /** One screen back when something other than Home is below, and Home otherwise. */
  const goBack = () => {
    if (returning) return;
    if (depth && depth > 1 && canJump(1)) jump(1);
    else goHome();
  };
  const isBelow = (target: Screen) => below === screenToUrl(target);
  /** Opens a section right above Home, so Back from it goes to Home and not through what was open. */
  const openSection = (next: Screen) => {
    if (returning) return;
    if (depth === 0) push(next);
    else if (depth && depth > 1 && canJump(depth - 1)) jump(depth - 1, next);
    else replace(next);
  };

  onMount(() => {
    save();
    const onPopState = (event: PopStateEvent) => {
      cancelSave();
      returning = false;
      const saved = event.state?.jiayou;
      previous = saved ? event.state.previous : undefined;
      below = saved ? event.state.below : undefined;
      depth = saved ? readDepth(event.state) : undefined;
      let next = saved ? parseScreen(event.state.screen) : urlToScreen(location.href);
      if (landing) {
        const target = landing;
        landing = undefined;
        return replace(target);
      }
      const current = screen();
      if (next?.page === 'vocabulario' && next.topic && !next.browse && !next.wordId &&
          current.page === 'vocabulary-review' && current.practiceId?.startsWith('topic:')) {
        next = practiceOrigin(current.practiceId);
      }
      if (!next || next.page === 'home') depth = 0;
      setScreen(reviewOrFallback(next ?? homeScreen));
    };
    const flush = () => { if (timer !== undefined) save(); };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pagehide', flush);
    onCleanup(() => {
      cancelSave();
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pagehide', flush);
    });
  });
  return { screen, push, replace, back, isBelow, goBack, goHome, openSection };
}
