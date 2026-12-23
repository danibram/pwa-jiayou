import { Show } from 'solid-js';
import { mistPhase } from '../utils/mistCurtain';

/** The mist crossed on the way into a session. It also takes the taps meant for a screen that is leaving. */
export default function MistCurtain() {
  return (
    <Show when={mistPhase() !== 'away'}>
      <div class="mist-curtain" classList={{ 'mist-curtain-lifting': mistPhase() === 'lifting' }} aria-hidden="true"><span /><span /><span /><span /></div>
    </Show>
  );
}
