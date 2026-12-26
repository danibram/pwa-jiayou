import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import { useLearningStore } from '../LearningStoreContext';
import { stillMotion } from '../../utils/motion';
import { animateGrowth, takeGrowth } from './treeGrowth';
import { isDark } from '../../utils/theme';
import type { Tree } from '../../utils/garden';
import { drawTree, fichaBotanica, loadSheet } from './drawTree';

export function gardenTheme() {
  const [night, setNight] = createSignal(isDark());
  const update = () => setNight(isDark());
  window.addEventListener('jiayou-theme', update);
  onCleanup(() => window.removeEventListener('jiayou-theme', update));
  return night;
}

export default function TreeCanvas(props: {
  tree: Tree;
  night: boolean;
  hidden?: boolean;
  mode: 'map' | 'detail' | 'mini';
}) {
  let canvas!: HTMLCanvasElement;
  const detail = props.mode === 'detail';
  const map = props.mode === 'map';
  const store = useLearningStore();
  const tree = createMemo(() => props.tree, undefined, {
    equals: (a, b) =>
      a.water === b.water &&
      a.stage === b.stage &&
      a.written === b.written &&
      a.flowers === b.flowers &&
      a.mist.downloaded === b.mist.downloaded,
  });
  const visible = createMemo(() => !props.hidden);
  createEffect(() => {
    if (!window.CanvasRenderingContext2D || !visible()) return;
    const current = tree();
    const night = props.night;
    const index = current.water.level - 1;
    const change = map || detail ? takeGrowth(store, current) : undefined;
    const before = change?.before;
    let cancelled = false;
    let stop: (() => void) | undefined;
    onCleanup(() => {
      cancelled = true;
      stop?.();
    });
    const paint = (target: HTMLCanvasElement, value = current) =>
      drawTree(target, value, night, map ? 'jardin' : detail, current.stage);
    const sheet = (value: Tree) =>
      value.stage === null ? undefined : loadSheet(fichaBotanica(value.stage, index).imagen);
    const old = before && sheet(before);
    const next = sheet(current);
    const grow = !!before && (!old || old.naturalWidth > 0) && !stillMotion();
    if (grow) paint(canvas, before);
    const ready = () => {
      if (cancelled) return;
      if (change && (grow || change.blooms) && !stillMotion()) {
        stop = animateGrowth(canvas, current, map, night, grow, change.blooms);
      } else paint(canvas);
    };
    if (!next || next.naturalWidth) ready();
    else {
      if (!grow) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      next
        .decode()
        .then(ready)
        .catch(() => {});
    }
  });
  const width = detail ? 1000 : map ? 480 : 240;
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      width={width}
      height={width * 0.775}
      class="block w-full"
    />
  );
}
