import type { LearningStore } from '../../stores/learningStore';
import type { Tree } from '../../utils/garden';
import { drawTree, treeHeight } from './drawTree';

const seen = new WeakMap<LearningStore, Map<number, Tree>>();

export function takeGrowth(store: LearningStore, tree: Tree) {
  let levels = seen.get(store);
  if (!levels) {
    levels = new Map();
    seen.set(store, levels);
  }
  const level = tree.water.level;
  const before = levels.get(level);
  levels.set(level, tree);
  if (!before || tree.stage === null || tree.stage < (before.stage ?? -1)) return;
  if (tree.stage === 0 && !before.mist.downloaded) return;
  const grows = tree.stage !== before.stage;
  const blooms = before.mist.downloaded ? Math.max(0, tree.flowers - before.flowers) : 0;
  if (grows || blooms) return { before: grows ? before : undefined, blooms };
}

const growthMs = 1600;
const bloomMs = 1200;
const staggerMs = 240;

export function animateGrowth(
  canvas: HTMLCanvasElement,
  tree: Tree,
  map: boolean,
  night: boolean,
  grows: boolean,
  blooms: number
) {
  const ctx = canvas.getContext('2d')!;
  const after = canvas.cloneNode() as HTMLCanvasElement;
  const bloom = drawTree(after, tree, night, map ? 'jardin' : true, tree.stage, blooms);
  const reveal =
    grows && tree.stage !== null ? inkReveal(canvas, after, tree.stage, map) : undefined;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now() + (map ? 440 : 180);
  const flowersAt = reveal ? growthMs : 0;
  const duration = flowersAt + (blooms ? bloomMs + (blooms - 1) * staggerMs : 0);
  if (!reveal) paintFlowers(0);
  let frame = requestAnimationFrame(step);
  function paintFlowers(elapsed: number) {
    ctx.save();
    ctx.resetTransform();
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(after, 0, 0);
    ctx.restore();
    bloom?.(ctx, (i) => Math.min(1, (elapsed - i * staggerMs) / bloomMs));
  }
  function step(now: number) {
    const elapsed = now - start;
    if (elapsed >= duration || reduced.matches) {
      drawTree(canvas, tree, night, map ? 'jardin' : true);
      return;
    }
    frame = requestAnimationFrame(step);
    if (elapsed <= 0) return;
    if (reveal && elapsed < flowersAt) reveal(elapsed / growthMs);
    else paintFlowers(elapsed - flowersAt);
  }
  return () => cancelAnimationFrame(frame);
}

function inkReveal(
  canvas: HTMLCanvasElement,
  after: HTMLCanvasElement,
  stage: number,
  map: boolean
) {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d')!;
  const before = canvas.cloneNode() as HTMLCanvasElement;
  const layer = canvas.cloneNode() as HTMLCanvasElement;
  const ink = layer.getContext('2d')!;
  before.getContext('2d')!.drawImage(canvas, 0, 0);
  const scale = width / 400;
  const reach = treeHeight(stage, map) * scale * 1.18;
  const softness = Math.max(75 * scale, reach * 0.6);
  return (t: number) => {
    // The ink spreads from the soil. Complementary masks keep shared strokes at full opacity.
    const radius = (reach + softness) * (t - Math.sin(2 * Math.PI * t) * 0.065);
    const x = 200 * scale;
    const y = 260 * scale;
    const mask = ctx.createRadialGradient(x, y, Math.max(0, radius - softness), x, y, radius);
    mask.addColorStop(0, `rgba(0,0,0,${Math.min(1, radius / softness)})`);
    mask.addColorStop(1, 'transparent');
    ctx.save();
    ctx.resetTransform();
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(before, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, width, height);
    ink.globalCompositeOperation = 'copy';
    ink.drawImage(after, 0, 0);
    ink.globalCompositeOperation = 'destination-in';
    ink.fillStyle = mask;
    ink.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  };
}
