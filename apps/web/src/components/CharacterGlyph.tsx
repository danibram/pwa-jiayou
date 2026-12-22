import { Component, type JSX, createEffect, createMemo, createResource, createSignal, createUniqueId, For, Show } from 'solid-js';
import RiceGrid from './RiceGrid';
import { loadStrokeData } from '../utils/strokeData';
import { hasStrokeData } from '../utils/levelPacks';

/** Median line of a stroke and its length, in the stroke data's 1024 grid. */
const medianOf = (points: number[][]) => {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return { d: points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' '), length };
};

/** A pen width that covers the widest stroke, so the clip shows the whole stroke once drawn. */
const PEN = 160;
const STROKE_GAP_MS = 120;
const strokeMs = (length: number) => Math.round(180 + length * 0.7);

/**
 * The character drawn from its stroke data, with the radical's strokes in jade.
 * Until the data loads, or when it is missing, the font draws the character instead.
 * Tap to replay the animation or retry a failed download.
 */
const CharacterGlyph: Component<{
  char: string;
  lang?: string;
  class?: string;
  style?: JSX.CSSProperties;
  onStrokeCount?: (count: number) => void;
}> = (props) => {
  const id = createUniqueId();
  /** Bumped on tap; a new value re-mounts the strokes, which restarts their animation. */
  const [run, setRun] = createSignal(0);
  const available = () => hasStrokeData(props.char);
  const [data, { refetch }] = createResource(() => available() && props.char, (char) => loadStrokeData(char).catch(() => undefined));
  const loaded = () => !available() || data.loading ? undefined : data();
  const failed = () => available() && !data.loading && !data();
  createEffect(() => props.onStrokeCount?.(loaded()?.strokes.length ?? 0));

  const strokes = createMemo(() => {
    const glyph = loaded();
    let at = 0;
    return glyph?.medians.map((points, index) => {
      const median = medianOf(points);
      const start = at;
      const duration = strokeMs(median.length);
      at += duration + STROKE_GAP_MS;
      const colour = glyph.radStrokes?.includes(index) ? 'rgb(var(--jade))' : 'rgb(var(--ink))';
      return { ...median, start, duration, colour, path: glyph.strokes[index] };
    });
  });

  return (
    <button
      type="button"
      class={`relative ${props.class ?? ''}`}
      style={props.style}
      disabled={!available()}
      aria-label={available() ? `${failed() ? 'Reintentar' : 'Repetir'} los trazos de ${props.char}` : props.char}
      onClick={() => failed() ? refetch() : setRun((n) => n + 1)}
    >
      <RiceGrid class="absolute inset-0 h-full w-full" />
      <Show
        when={strokes()}
        fallback={
          <>
            <svg viewBox="0 0 100 100" class="absolute inset-0 h-full w-full" role="img" aria-label={props.char}>
              <text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="72" fill="currentColor" class="font-hanzi" lang={props.lang ?? 'zh-CN'}>
                {props.char}
              </text>
            </svg>
            <Show when={failed()}><span class="absolute inset-x-0 bottom-0 bg-surface text-xs text-jade">Reintentar</span></Show>
          </>
        }
      >
        {(lines) => (
          <svg viewBox="0 0 1024 1024" class="absolute inset-[6%] h-[88%] w-[88%]" role="img" aria-label={props.char}>
            <g transform="translate(0, 900) scale(1, -1)">
              <For each={lines()}>{(stroke) => <path d={stroke.path} fill="rgb(var(--ink) / 0.12)" />}</For>
              <For each={[run()]}>
                {(pass) => (
                  <For each={lines()}>
                    {(stroke, index) => {
                      const clip = `${id}-${pass}-${index()}`;
                      const dash = stroke.length + PEN;
                      return (
                        <>
                          <clipPath id={clip}><path d={stroke.path} /></clipPath>
                          <path
                            d={stroke.d}
                            clip-path={`url(#${clip})`}
                            fill="none"
                            stroke={stroke.colour}
                            stroke-width={PEN}
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            class="glyph-stroke"
                            style={{
                              'stroke-dasharray': `${dash} ${dash}`,
                              'stroke-dashoffset': `${dash}`,
                              'animation-duration': `${stroke.duration}ms`,
                              'animation-delay': `${stroke.start}ms`,
                            }}
                          />
                        </>
                      );
                    }}
                  </For>
                )}
              </For>
            </g>
          </svg>
        )}
      </Show>
    </button>
  );
};

export default CharacterGlyph;
