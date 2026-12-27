import { For, type JSX } from 'solid-js';
import type { WaterView } from '../utils/mistMap';

/**
 * The map painting with a bank of clouds over each water. The clouds thin where words were seen and move
 * apart where they are recalled. Decorative: whoever renders it says the counts.
 */
export default function MistMap(props: { waters: readonly WaterView[]; mask?: string; children?: JSX.Element }) {
  return (
    <div class="mist-map">
      <div class="mist-layer" style={{ 'mask-image': props.mask }} aria-hidden="true">
        <For each={props.waters.map(({ water }) => water)}>{(water, index) => {
          const view = () => props.waters[index()];
          return (
            <For each={water.clouds}>{({ x, y, width, height }, side) => (
              <span
                class="cloud"
                data-side={side() % 2 ? 'right' : 'left'}
                style={{
                  left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%`,
                  '--thin': view().thin, '--clear': view().clear, 'animation-delay': `${-water.level * 3 - side() * 5}s`,
                }}
                aria-hidden="true"
              />
            )}</For>
          );
        }}</For>
      </div>
      {props.children}
    </div>
  );
}
