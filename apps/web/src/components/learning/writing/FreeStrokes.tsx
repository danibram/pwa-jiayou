import { Component, createSignal, Show } from 'solid-js';
import Pinyin from '../../Pinyin';
import StrokeCanvas, { type StrokeCanvasApi } from '../../StrokeCanvas';
import { CANVAS_MAX } from './layout';
import WatchStrokes from './WatchStrokes';

interface FreeStrokesProps {
  character: string;
  meaning: string;
  pinyin: string;
  /** Why this view records nothing, said once under the strokes. */
  note: string;
}

/** Free practice has no session and records no answers. */
const FreeStrokes: Component<FreeStrokesProps> = (props) => {
  const [writing, setWriting] = createSignal(false);
  let canvas: StrokeCanvasApi | undefined;
  return (
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4 [justify-content:safe_center] animate-rise [animation-delay:60ms]">
      <div class="px-2 pb-3 text-center">
        <p class="font-sans text-2xl font-semibold leading-tight text-balance">{props.meaning}</p>
        <Show when={props.pinyin}>
          <Pinyin text={props.pinyin} class="mt-1 text-xl font-medium" />
        </Show>
      </div>
      <Show when={writing()} fallback={<WatchStrokes char={props.character} />}>
        <div class="mx-auto w-full" style={{ 'max-width': CANVAS_MAX }}>
          <StrokeCanvas char={props.character} mode="write" step={null} showOutline startHint="always" api={(api) => (canvas = api)} />
        </div>
        <button type="button" class="btn-quiet mt-3 h-11 self-center px-4 text-sm" onClick={() => canvas?.restartQuiz()}>Volver a calcar</button>
      </Show>
      <button type="button" class="btn-ink mt-3 h-12 w-full shrink-0" onClick={() => setWriting(!writing())}>
        {writing() ? 'Ver trazos' : 'Calcar'}
      </button>
      <p class="mt-3 text-center text-sm text-ink-soft">{props.note}</p>
    </div>
  );
};

export default FreeStrokes;
