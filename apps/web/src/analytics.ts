import posthog from 'posthog-js/no-external';
import 'posthog-js/dist/exception-autocapture';
import 'posthog-js/dist/web-vitals';
import type { SessionMode } from '@jiayou/learning/types';
import type { SessionSummary } from '@jiayou/learning/sessions';
import type { ListId } from './data/lists';
import type { Screen } from './screen';

const PROJECT_TOKEN = 'phc_vWPtVkYEAUmeRNLqtmsac23SguSjwk3mSADNDiwxKm8U';

let enabled = false;

export function initAnalytics() {
  if (!import.meta.env.PROD) return;
  const host = location.hostname;
  if (host === 'localhost' || host.endsWith('.localhost') || host.startsWith('127.') || host === '[::1]') return;

  posthog.init(PROJECT_TOKEN, {
    api_host: 'https://eu.i.posthog.com',
    cookieless_mode: 'always',
    person_profiles: 'never',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: true,
    capture_performance: { web_vitals: true, web_vitals_attribution: false },
    disable_session_recording: true,
    advanced_disable_flags: true,
  });
  enabled = true;
  posthog.capture('$pageview');
}

export function captureScreen(page: Screen['page'] | 'listas') {
  if (enabled) posthog.capture('screen_view', { screen: page });
}

export function captureListsSelected(lists: readonly ListId[], initial: boolean) {
  if (enabled) posthog.capture('study_lists_selected', { lists: [...lists].sort(), initial });
}

export function captureListDownloadFailed(lists: readonly ListId[]) {
  if (enabled) posthog.capture('study_list_download_failed', { lists: [...lists].sort() });
}

export function captureStudyStarted(mode: SessionMode, cards: number) {
  if (enabled) posthog.capture('study_session_started', { mode, cards_planned: cards });
}

export function captureStudyCompleted(mode: SessionMode, summary: SessionSummary) {
  if (!enabled) return;
  posthog.capture('study_session_completed', {
    mode,
    words_taught: summary.items.filter((item) => item.taught && item.firstSeen).length,
    practice_answers: summary.recorded.practice,
    scheduled_reviews: summary.recorded['scheduled-review'],
    invalid_attempts: summary.recorded['invalid-attempt'],
  });
}

export function captureWelcome(step: 'started' | 'completed') {
  if (enabled) posthog.capture(`welcome_${step}`);
}
