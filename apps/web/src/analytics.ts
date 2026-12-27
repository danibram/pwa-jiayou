import type { SessionMode } from '@jiayou/learning/types';
import type { SessionSummary } from '@jiayou/learning/sessions';
import type { ListId } from './data/lists';
import type { Screen } from './screen';

type Client = ReturnType<typeof import('./posthog').startPosthog>;
let client: Promise<Client | undefined> | undefined;

export function initAnalytics() {
  if (!import.meta.env.PROD) return;
  const host = location.hostname;
  if (host === 'localhost' || host.endsWith('.localhost') || host.startsWith('127.') || host === '[::1]') return;

  client ??= new Promise<void>((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', () => resolve(), { once: true });
  }).then(() => import('./posthog')).then(({ startPosthog }) => startPosthog()).catch(() => undefined);
}

function capture(event: string, properties: Record<string, unknown> = {}) {
  void client?.then((sdk) => sdk?.capture(event, properties));
}

export function captureScreen(page: Screen['page'] | 'listas') {
  capture('screen_view', { screen: page });
}

export function captureListsSelected(lists: readonly ListId[], initial: boolean) {
  capture('study_lists_selected', { lists: [...lists].sort(), initial });
}

export function captureListDownloadFailed(lists: readonly ListId[]) {
  capture('study_list_download_failed', { lists: [...lists].sort() });
}

export function captureStudyStarted(mode: SessionMode, cards: number) {
  capture('study_session_started', { mode, cards_planned: cards });
}

export function captureStudyCompleted(mode: SessionMode, summary: SessionSummary) {
  if (!client) return;
  capture('study_session_completed', {
    mode,
    words_taught: summary.items.filter((item) => item.taught && item.firstSeen).length,
    practice_answers: summary.recorded.practice,
    scheduled_reviews: summary.recorded['scheduled-review'],
    invalid_attempts: summary.recorded['invalid-attempt'],
  });
}

export function captureWelcome(step: 'started' | 'completed') {
  capture(`welcome_${step}`);
}
