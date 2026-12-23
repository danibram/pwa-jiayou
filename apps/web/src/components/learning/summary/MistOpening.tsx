import { For } from 'solid-js';
import { waterView, type MistLift } from '../../../utils/mistMap';
import { createReveal } from '../../../utils/motion';
import WaterStrip from '../../WaterStrip';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The mist opening over the water the session advanced most, from how it was to how it is now. */
export default function MistOpening(props: { lifts: readonly MistLift[] }) {
  const moved = (lift: MistLift) => lift.newlyMet + lift.newlyRecalled;
  const main = () => props.lifts.reduce((most, lift) => (moved(lift) > moved(most) ? lift : most));
  const progress = createReveal(1400, 500);
  const view = () => {
    const { water, met, recalled, total, newlyMet, newlyRecalled } = main();
    const [before, now] = [waterView(water, { met: met - newlyMet, recalled: recalled - newlyRecalled, total }), waterView(water, { met, recalled, total })];
    const between = (from: number, to: number) => from + (to - from) * progress();
    return { water, thin: between(before.thin, now.thin), clear: between(before.clear, now.clear) };
  };
  const opened = () => props.lifts.some((lift) => lift.newlyRecalled);
  return (
    <section class="mt-4 overflow-hidden rounded-tile border border-line text-left" aria-label="Niebla que se abre">
      <WaterStrip view={view()} />
      <div class="bg-surface px-4 py-3">
        <h3 class="font-display text-xl">{opened() ? 'La niebla se abre' : 'La niebla se aclara'}</h3>
        <For each={props.lifts}>{({ water, newlyMet, newlyRecalled, met, recalled, total }) => (
          <p class="mt-0.5 text-sm tabular-nums">
            <span class="font-hanzi text-lg leading-none" lang="zh-CN" aria-hidden="true">{water.glyph}</span> HSK {water.level}:{' '}
            {newlyRecalled
              ? `${plural(newlyRecalled, 'palabra recordada', 'palabras recordadas')} más, ${recalled} de ${total}`
              : `${plural(newlyMet, 'palabra nueva', 'palabras nuevas')}, ${met} de ${total} vistas`}
          </p>
        )}</For>
        {!opened() && <p class="mt-1 text-sm text-ink-soft">Se abrirá del todo cuando las recuerdes otro día.</p>}
      </div>
    </section>
  );
}
