import { createEffect, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';

interface Splash { x: number; y: number; heat: number; drops: { angle: number; reach: number; size: number; delay: number; tone: number }[]; praise?: Praise }
interface Praise { hanzi: string; spanish: string }

/** The seal stamped on a run of right answers. After the last one it comes back every ten. */
const PRAISE: Record<number, Praise> = {
  3: { hanzi: '好', spanish: '¡Vas bien!' },
  5: { hanzi: '真棒', spanish: '¡Qué bueno!' },
  10: { hanzi: '太棒了', spanish: '¡Genial!' },
};
export const praiseFor = (streak: number): Praise | undefined => PRAISE[streak] ?? (streak > 10 && streak % 10 === 0 ? PRAISE[10] : undefined);

const SHOWN_MS = 1500;

/**
 * Ink and water thrown from the finger on every right answer without hints, wider as the run grows. It
 * follows the run and not the card, so every kind of card shares it, writing included, and an undone answer throws none.
 */
export default function InkSplash(props: { streak: number }) {
  const [splashes, setSplashes] = createSignal<Splash[]>([]);
  let touched: { x: number; y: number; at: number } | undefined;
  const remember = (event: PointerEvent) => { touched = { x: event.clientX, y: event.clientY, at: event.timeStamp }; };
  onMount(() => window.addEventListener('pointerdown', remember, true));
  const timers = new Set<ReturnType<typeof setTimeout>>();
  onCleanup(() => {
    window.removeEventListener('pointerdown', remember, true);
    for (const timer of timers) clearTimeout(timer);
  });

  const origin = () => {
    if (touched && performance.now() - touched.at < 1200) return touched;
    const box = document.querySelector('.study-hit')?.getBoundingClientRect();
    return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: innerWidth / 2, y: innerHeight * 0.45 };
  };

  createEffect(on(() => props.streak, (streak, previous) => {
    if (previous === undefined || streak <= previous) return;
    const heat = Math.min(streak, 10);
    const count = 12 + heat;
    const { x, y } = origin();
    const praise = praiseFor(streak);
    const splash: Splash = {
      x, y, heat, praise,
      drops: Array.from({ length: count }, (_, i) => ({
        angle: (i / count) * 360 + Math.random() * 24,
        reach: (95 + heat * 13) * (0.55 + Math.random() * 0.75),
        size: 7 + Math.random() * (10 + heat),
        delay: Math.random() * 50,
        tone: i % 4,
      })),
    };
    navigator.vibrate?.(praise ? [14, 50, 22] : 12);
    setSplashes((open) => [...open, splash]);
    const timer = setTimeout(() => {
      timers.delete(timer);
      setSplashes((open) => open.filter((other) => other !== splash));
    }, SHOWN_MS);
    timers.add(timer);
  }));

  return (
    <div class="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      <For each={splashes()}>{(splash) => (
        <>
          <div class="splash" style={{ left: `${splash.x}px`, top: `${splash.y}px` }}>
            <span class="splash-wash" style={{ '--heat': splash.heat }} />
            <span class="splash-ring" /><span class="splash-ring [animation-delay:110ms]" />
            <For each={splash.drops}>{(drop) => (
              <span class="splash-drop" data-tone={drop.tone}
                style={{ '--angle': `${drop.angle}deg`, '--reach': `${drop.reach}px`, '--size': `${drop.size}px`, 'animation-delay': `${drop.delay}ms` }} />
            )}</For>
          </div>
          <Show when={splash.praise}>{(praise) => (
            <div class="praise-seal">
              <span class="font-hanzi" lang="zh-CN" style={{ '--n': praise().hanzi.length }}>{praise().hanzi}</span>
              <small>{praise().spanish}</small>
            </div>
          )}</Show>
        </>
      )}</For>
    </div>
  );
}
