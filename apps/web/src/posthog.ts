import posthog from 'posthog-js/no-external';
import 'posthog-js/dist/exception-autocapture';
import 'posthog-js/dist/web-vitals';

const PROJECT_TOKEN = 'phc_vWPtVkYEAUmeRNLqtmsac23SguSjwk3mSADNDiwxKm8U';

export function startPosthog() {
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
  posthog.capture('$pageview');
  return posthog;
}
