import { createMemo, For, Show, type JSX } from 'solid-js';
import { waters, type Water } from '../../data/waters';
import type { LevelMist, WaterView } from '../../utils/mistMap';
import TreeCanvas, { gardenTheme } from '../garden/TreeCanvas';
import { firstBranches, type Tree } from '../../utils/garden';
import RiverScene from './RiverScene';
import MistMap from '../MistMap';

export interface RiverLevel { tree: Tree; water: Water; mist: LevelMist; planned: boolean; due: number }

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
  const night = gardenTheme();
  const trees = createMemo(() => props.levels.map(level => level.tree));
  const camera = (): JSX.CSSProperties => {
    const spot = props.aim?.view ?? { x: 50, y: 50 };
    return { '--fx': spot.x / 100, '--fy': spot.y / 100 };
  };
  return (
    <div class="river-map" classList={{ 'river-near': props.near === 'near', 'river-through': props.near === 'through' }} style={camera()}>
      <MistMap waters={props.views}>
        <RiverScene trees={trees()} night={night()} />
        <span class="river-sun" aria-hidden="true" />
        <span class="ridge-mist" aria-hidden="true" />
        <span class="ridge-mist ridge-end" aria-hidden="true" />
        <For each={waters}>{(water, index) => {
          const level = () => props.levels[index()];
          const tree = () => level().tree;
          const undiscovered = () => tree().stage === null;
          const lowMist = () => Math.max(0, 1 - Math.sqrt(tree().written / firstBranches)) * (1 - props.views[index()].clear);
          return (
            <>
            <span aria-hidden="true" class="low-mist" classList={{ dense: undiscovered() }}
              style={{ left: water.view.x+'%', top: water.view.y+'%', width: water.width*2.4+'%', opacity: lowMist(), 'animation-delay': -(index()*13+5)+'s' }} />
            <button
              type="button"
              class="tree-marker"
              classList={{ 'unexplored': undiscovered(), 'in-view': props.aim === water }}
              style={{ left: water.view.x+'%', top: water.view.y+'%', '--width': water.width+'%' }}
              aria-description={tree().label}
              disabled={props.near !== 'far'}
              onClick={() => props.onOpen(water)}
              data-level={water.level}
              aria-label={describe(level())}
            >
              <TreeCanvas tree={tree()} mode="map" night={night()}
                hidden={props.near === 'near' && props.aim !== water} />
              <span class="water-label" classList={{ 'water-label-planned': level().planned }} lang="zh-CN" aria-hidden="true">
                {water.grade}
                <Show when={level().due}>{(due) => <span class="water-due">{due() > 99 ? '99+' : due()}</span>}</Show>
              </span>
            </button>
            </>
          );
        }}</For>
      </MistMap>
    </div>
  );
}
