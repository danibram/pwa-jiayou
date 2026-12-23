import type { HskLevel } from '../types';

/** A place on the map painting, in percent of its width and height. */
interface Spot { x: number; y: number }

/** One HSK level as a water of the map. */
export interface Water {
  level: HskLevel;
  /** The water's name: 泉 spring, 溪 stream, 江 river, 湖 lake, 海 sea, 云 clouds. */
  glyph: string;
  /** Centre of its label. */
  label: Spot;
  /** Where the camera looks when the level opens. */
  view: Spot;
  /** The clouds over it, by their centre and size. They leave as the level's words are recalled. */
  clouds: readonly (Spot & { width: number; height: number })[];
}

const cloud = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

export const waters: readonly Water[] = [
  { level: 1, glyph: '泉', label: { x: 45, y: 16 }, view: { x: 18, y: 13 }, clouds: [cloud(17, 9, 56, 11), cloud(24, 19, 54, 9)] },
  { level: 2, glyph: '溪', label: { x: 25, y: 46.5 }, view: { x: 24, y: 37 }, clouds: [cloud(24, 32, 62, 11), cloud(12, 41, 54, 10)] },
  { level: 3, glyph: '江', label: { x: 30, y: 65 }, view: { x: 48, y: 53 }, clouds: [cloud(58, 48, 60, 10), cloud(20, 57, 58, 10)] },
  { level: 4, glyph: '湖', label: { x: 74, y: 68.5 }, view: { x: 84, y: 62 }, clouds: [cloud(86, 59, 50, 10), cloud(74, 66, 52, 8)] },
  { level: 5, glyph: '海', label: { x: 42, y: 80 }, view: { x: 38, y: 88 }, clouds: [cloud(24, 90, 66, 10), cloud(78, 85, 60, 10)] },
  { level: 6, glyph: '云', label: { x: 74, y: 35 }, view: { x: 76, y: 17 }, clouds: [cloud(72, 11, 60, 11), cloud(86, 24, 54, 10)] },
];
