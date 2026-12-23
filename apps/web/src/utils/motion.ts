import { createSignal, onCleanup, onMount, type Accessor } from 'solid-js';

/** The learner asked for less motion, or the browser cannot say. */
export const stillMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;

/** Goes from 0 to 1 once the component is on screen, slowing down at the end. Starts at 1 when motion is off. */
export const createReveal = (ms: number, delay = 0): Accessor<number> => {
  const still = stillMotion();
  const [progress, setProgress] = createSignal(still ? 1 : 0);
  onMount(() => {
    if (still) return;
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const part = Math.min(1, Math.max(0, (now - start - delay) / ms));
      setProgress(1 - (1 - part) ** 3);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    onCleanup(() => cancelAnimationFrame(frame));
  });
  return progress;
};
