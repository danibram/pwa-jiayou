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

/**
 * A reload keeps history.state and the URL, so the saved screen wins when both agree: it still knows
 * `from` and `returnTo`. A typed or shared URL arrives without state and is read from the path alone.
 */
const startScreen = () => {
  const fromUrl = urlToScreen(location.href);
  const saved = history.state?.jiayou ? parseScreen(history.state.screen) : undefined;
  if (saved && fromUrl && screenToUrl(saved) === screenToUrl(fromUrl)) {
    return { screen: reviewOrFallback(saved), previous: history.state.previous };
  }
  return { screen: reviewOrFallback(fromUrl ?? homeScreen), previous: undefined };
};

/** Keeps the browser history and URL in step with the screen. Call it from the app setup. */
export function createScreenHistory() {
  const start = startScreen();
  const [screen, setScreen] = createSignal<Screen>(start.screen);
  let previous: Screen['page'] | undefined = start.previous;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let returning = false;

  const entry = () => ({ jiayou: true, screen: screen(), previous });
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
    history.pushState({ jiayou: true, screen: next, previous }, '', screenToUrl(next));
    setScreen(next);
  };
  const replace = (next: Screen, defer = false) => {
    if (returning) return;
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

  onMount(() => {
    save();
    const onPopState = (event: PopStateEvent) => {
      cancelSave();
      returning = false;
      const saved = event.state?.jiayou;
      previous = saved ? event.state.previous : undefined;
      let next = saved ? parseScreen(event.state.screen) : urlToScreen(location.href);
      const current = screen();
      if (next?.page === 'vocabulario' && next.topic && !next.browse && !next.wordId &&
          current.page === 'vocabulary-review' && current.practiceId?.startsWith('topic:')) {
        next = practiceOrigin(current.practiceId);
      }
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
  return { screen, push, replace, back, goHome: () => back(homeScreen) };
}
