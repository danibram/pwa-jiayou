import { createSignal } from 'solid-js';
import { stillMotion } from './motion';

/** The mist that covers one screen and clears over the next. */
type Phase = 'away' | 'closing' | 'lifting';

/** How long the mist takes to cover the screen. The river map flies in during the same time. */
export const CLOSING_MS = 720;
const LIFTING_MS = 760;

const [phase, setPhase] = createSignal<Phase>('away');
export const mistPhase = phase;

/** Changes the screen behind the mist. Going back while it closes calls the trip off. */
export const throughMist = (arrive: () => void, calledOff?: () => void) => {
  if (stillMotion() || import.meta.env.MODE === 'test') return arrive();
  if (phase() === 'closing') return;
  setPhase('closing');
  const finish = (next: () => void) => {
    clearTimeout(timer);
    window.removeEventListener('popstate', turnBack);
    next();
    setPhase('lifting');
    setTimeout(() => setPhase((now) => (now === 'lifting' ? 'away' : now)), LIFTING_MS);
  };
  const turnBack = () => finish(() => calledOff?.());
  const timer = setTimeout(() => finish(arrive), CLOSING_MS);
  window.addEventListener('popstate', turnBack);
};
