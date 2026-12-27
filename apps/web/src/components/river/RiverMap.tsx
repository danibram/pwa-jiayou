import { createMemo, For, type JSX } from 'solid-js';
import { waters, type Water } from '../../data/waters';
import type { LevelMist, WaterView } from '../../utils/mistMap';
import TreeCanvas, { gardenTheme } from '../garden/TreeCanvas';
import { firstBranches, type Tree } from '../../utils/garden';
import RiverScene from './RiverScene';
import MistMap from '../MistMap';

const position = (water: Water) => ({ left: water.view.x+'%', top: water.view.y+'%', '--width': water.width+'%' });

export interface RiverLevel { tree: Tree; water: Water; mist: LevelMist; planned: boolean; due: number }

/** What a level is called for someone who does not see the map. */
const describe = ({ water, mist, due }: RiverLevel) => [
  `HSK ${water.level}`,
  mist.downloaded ? `${mist.met} de ${mist.total} palabras vistas, ${mist.recalled} ${mist.recalled === 1 ? 'recordada' : 'recordadas'}` : `${mist.total} palabras, sin descargar`,
  ...(due ? [`${due} por repasar`] : []),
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
  const completed = createMemo(() => new Set(trees()
    .filter(tree => tree.total > 0 && tree.written >= tree.total)
    .map(tree => tree.water.level)));
  const cloudy = createMemo(() => props.views.filter(view => !completed().has(view.water.level)));
  // A neighbouring cloud can drift over a finished tree. Keep the clearing anchored to the map.
  const mask = createMemo(() => waters.filter(water => completed().has(water.level)).map(({ view, width }) =>
    `radial-gradient(ellipse ${width}% ${width * 0.53}% at ${view.x}% ${view.y - 5}%, transparent 64%, black 100%)`
  ).join(', ') || undefined);
  const camera = (): JSX.CSSProperties => {
    const spot = props.aim?.view ?? { x: 50, y: 50 };
    return { '--fx': spot.x / 100, '--fy': spot.y / 100 };
  };
  return (
    <div class="river-map" classList={{ 'river-near': props.near === 'near', 'river-through': props.near === 'through' }} style={camera()}>
      <MistMap waters={cloudy()} mask={mask()}>
        <RiverScene trees={trees()} night={night()} />
        <span class="river-sun" aria-hidden="true" />
        <div class="river-haze" style={{ 'mask-image': mask() }} aria-hidden="true">
          <span class="ridge-mist" classList={{ cleared: completed().has(1) }} />
          <span class="ridge-mist ridge-end" classList={{ cleared: completed().has(6) }} />
          <For each={waters}>{(water, index) => {
            const tree = () => trees()[index()];
            const lowMist = () => Math.max(0, 1 - Math.sqrt(tree().written / firstBranches)) * (1 - props.views[index()].clear);
            return (
              <>
                <span class="low-mist" classList={{ dense: tree().stage === null, reverse: index() % 2 === 0 }}
                  style={{ left: water.view.x+'%', top: water.view.y+'%', width: water.width*2.4+'%', opacity: lowMist(), 'animation-delay': -(index()*13+5)+'s' }} />
                <span class="tree-fog" classList={{ unexplored: tree().stage === null }} style={position(water)} />
              </>
            );
          }}</For>
        </div>
        <For each={waters}>{(water, index) => {
          const level = () => props.levels[index()];
          const tree = () => level().tree;
          return (
            <button
              type="button"
              class="tree-marker"
              classList={{ 'in-view': props.aim === water }}
              style={position(water)}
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
              </span>
            </button>
          );
        }}</For>
      </MistMap>
    </div>
  );
}
