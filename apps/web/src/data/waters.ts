import type { HskLevel } from '../types';

/** A place on the map painting, in percent of its width and height. */
interface Spot { x: number; y: number }

/** One HSK level as a water of the map. */
export interface Water {
  level: HskLevel;
  /** The water's name: 泉 spring, 溪 stream, 江 river, 湖 lake, 海 sea, 云 clouds. */
  glyph: string;
  grade: string;
  name: string;
  width: number;
  /** Centre of its label. */
  label: Spot;
  /** Where the camera looks when the level opens. */
  view: Spot;
  /** The clouds over it, by their centre and size. They leave as the level's words are recalled. */
  clouds: readonly (Spot & { width: number; height: number })[];
}

const cloud = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

export const waters: readonly Water[] = [
  { level: 1, glyph: '泉', grade: '一级', name: 'Manantial', width: 22,
    label: { x: 15.5, y: 28.0 }, view: { x: 15.5, y: 24.7 }, clouds: [cloud(12, 13, 51, 9), cloud(17, 20, 47, 5.5)] },
  { level: 2, glyph: '溪', grade: '二级', name: 'Arroyo', width: 24,
    label: { x: 30, y: 40.5 }, view: { x: 30, y: 37.2 }, clouds: [cloud(17, 30, 51, 8), cloud(32, 33.5, 45, 5)] },
  { level: 3, glyph: '江', grade: '三级', name: 'Río', width: 26,
    label: { x: 58.5, y: 48.3 }, view: { x: 58.5, y: 45 }, clouds: [cloud(60, 38, 53, 7), cloud(59, 42, 37, 4)] },
  { level: 4, glyph: '湖', grade: '四级', name: 'Lago', width: 28,
    label: { x: 83.5, y: 59.1 }, view: { x: 83.5, y: 55.8 }, clouds: [cloud(88, 48, 42, 8), cloud(85, 51, 46, 5)] },
  { level: 5, glyph: '海', grade: '五级', name: 'Mar', width: 30,
    label: { x: 27, y: 60.2 }, view: { x: 27, y: 56.9 }, clouds: [cloud(23, 50, 53, 7), cloud(9, 53, 47, 5)] },
  { level: 6, glyph: '云', grade: '六级', name: 'Nubes', width: 25,
    label: { x: 77.5, y: 33.1 }, view: { x: 77.5, y: 29.8 }, clouds: [cloud(83, 17, 60, 10), cloud(79, 24, 52, 6.5)] },
];
