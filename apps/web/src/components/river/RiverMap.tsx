import { For, Show, type JSX } from 'solid-js';
import { waters, type Water } from '../../data/waters';
import type { LevelMist, WaterView } from '../../utils/mistMap';
import MistMap from '../MistMap';

export interface RiverLevel { water: Water; mist: LevelMist; planned: boolean; due: number }

/** What a level is called for someone who does not see the map. */
const describe = ({ water, mist, planned, due }: RiverLevel) => [
  `HSK ${water.level}`,
  mist.downloaded ? `${mist.met} de ${mist.total} palabras vistas, ${mist.recalled} ${mist.recalled === 1 ? 'recordada' : 'recordadas'}` : `${mist.total} palabras, sin descargar`,
  ...(due ? [`${due} por repasar`] : []),
  ...(planned ? ['en tu plan'] : []),
].join(', ');

/**
 * The river as one picture, with a camera. `aim` is the water it looks at, and `near` how close it is.
 * Nothing is locked, so every level opens.
 */
export default function RiverMap(props: {
  levels: readonly RiverLevel[];
  views: readonly WaterView[];
  aim?: Water;
  near: 'far' | 'near' | 'through';
  onOpen: (water: Water) => void;
}) {
  const camera = (): JSX.CSSProperties => {
    const spot = props.aim?.view ?? { x: 50, y: 50 };
    return { '--fx': spot.x / 100, '--fy': spot.y / 100 };
  };
  return (
    <div class="river-map" classList={{ 'river-near': props.near === 'near', 'river-through': props.near === 'through' }} style={camera()}>
      <MistMap waters={props.views}>
        <For each={waters}>{(water, index) => {
          const level = () => props.levels[index()];
          const mist = () => level().mist;
          return (
            <button
              type="button"
              class="water-label"
              classList={{ 'water-label-planned': level().planned }}
              style={{ left: `${water.label.x}%`, top: `${water.label.y}%` }}
              disabled={props.near !== 'far'}
              onClick={() => props.onOpen(water)}
              data-level={water.level}
              aria-label={describe(level())}
            >
              <span class="font-hanzi text-2xl leading-none" lang="zh-CN" aria-hidden="true">{water.glyph}</span>
              <span class="text-left leading-tight">
                <span class="block text-sm font-semibold">HSK {water.level}</span>
                <small class="block text-xs tabular-nums opacity-85">{mist().met ? `${mist().met} de ${mist().total}` : `${mist().total} palabras`}</small>
              </span>
              <Show when={level().due}>{(due) => <span class="water-due">{due() > 99 ? '99+' : due()}</span>}</Show>
            </button>
          );
        }}</For>
      </MistMap>
    </div>
  );
}
