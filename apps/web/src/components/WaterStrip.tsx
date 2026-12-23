import type { WaterView } from '../utils/mistMap';
import MistMap from './MistMap';

/** Height over width of the map painting. */
const MAP_RATIO = 1376 / 768;

/** The part of the map where a water is, under its mist. */
export default function WaterStrip(props: { view: WaterView; class?: string }) {
  /** How far down the map the water is, in widths of the strip. */
  const centre = () => props.view.water.view.y * MAP_RATIO;
  return (
    <div class={`mist-strip ${props.class ?? 'h-36'}`}>
      <div style={{ top: `clamp(100% - ${100 * MAP_RATIO}cqw, 50% - ${centre()}cqw, 0px)` }}>
        <MistMap waters={[props.view]} />
      </div>
    </div>
  );
}
