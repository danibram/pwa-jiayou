import { createEffect, createSignal, For, onCleanup, Show } from 'solid-js';
import type { Tree } from '../../utils/garden';
import Drawer from '../Drawer';
import { type GardenTotals, animales, backgrounds, dibujarRio, drawCard } from './drawCard';
import { fichaBotanica, loadSheet } from './drawTree';

export default function GardenCard(props: { trees: readonly Tree[]; totals: GardenTotals; onClose: () => void }) {
  const [animal, setAnimal] = createSignal(4);
  const [layout, setLayout] = createSignal(0);
  const [alias, setAlias] = createSignal('');
  const [file, setFile] = createSignal<File>();
  const [error, setError] = createSignal('');
  const sheets = backgrounds.map(loadSheet);
  const previews: HTMLCanvasElement[] = [];
  let canvas!: HTMLCanvasElement;
  const labels = ['Río', 'Herbario', 'Cuaderno'];
  const ready = Promise.all([...sheets.map((sheet) => sheet.decode()), document.fonts.ready])
    .then(() => {
      previews.forEach((preview, i) => dibujarRio(preview, sheets, i, 180, 120));
      return true;
    })
    .catch(() => false);
  createEffect(() => {
    const [sign, format, name, trees, totals] = [animal(), layout(), alias(), props.trees, props.totals] as const;
    setError('');
    setFile(undefined);
    let stale = false;
    const failed = () => {
      if (!stale) setError('No se pudo crear la tarjeta. Prueba a abrirla de nuevo.');
    };
    const timer = setTimeout(async () => {
      try {
        if (!(await ready)) return failed();
        await Promise.all(
          trees.map(({ stage }, i) =>
            stage === null ? null : loadSheet(fichaBotanica(stage, i).imagen).decode()
          )
        );
        if (stale) return;
        drawCard(canvas, sheets, trees, totals, sign, format, name);
        canvas.toBlob((blob) => {
          if (stale) return;
          if (!blob) return failed();
          setFile(
            new File([blob], 'Jiayou-' + ['rio', 'herbario', 'cuaderno'][format] + '.png', {
              type: 'image/png',
            })
          );
        }, 'image/png');
      } catch {
        failed();
      }
    }, 90);
    onCleanup(() => {
      stale = true;
      clearTimeout(timer);
    });
  });
  function download() {
    const png = file();
    if (!png) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(png);
    link.download = png.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  async function share() {
    const png = file();
    if (!png) return;
    try {
      await navigator.share({ files: [png] });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError'))
        setError('No se pudo compartir. Puedes descargar el PNG.');
    }
  }
  return (
    <Drawer onClose={props.onClose} aria-labelledby="share-garden" class="px-4 pb-6">
      <h2 class="my-3 text-center font-display text-xl" id="share-garden">
        Tu tarjeta
      </h2>
      <canvas
        ref={canvas}
        role="img"
        aria-label="Vista previa de tu jardín"
        width="1080"
        height="1350"
        class="mx-auto w-full max-w-[min(31dvh,20rem)] rounded-xl shadow-card"
      />
      <div role="group" aria-label="Diseño" class="my-3 grid grid-cols-3 gap-1">
        <For each={labels}>
          {(label, i) => (
            <button
              class="btn-quiet h-11 text-sm aria-pressed:bg-action aria-pressed:text-on-action"
              aria-pressed={layout() === i()}
              onClick={() => setLayout(i())}
            >
              {label}
            </button>
          )}
        </For>
      </div>
      <p class="mb-2 text-sm">Elige tu animal del zodiaco chino.</p>
      <div role="group" aria-label="Zodiaco chino" class="grid grid-cols-4 gap-1 sm:grid-cols-6">
        <For each={animales}>
          {([label, glyph, reading], i) => (
            <button
              title={glyph + ' · ' + reading}
              aria-pressed={animal() === i()}
              onClick={() => setAnimal(i())}
              class="overflow-hidden rounded-lg border border-line pb-1 text-xs aria-pressed:border-action aria-pressed:bg-action aria-pressed:text-on-action"
            >
              <canvas
                ref={(el) => {
                  previews[i()] = el;
                }}
                aria-hidden="true"
                width="180"
                height="120"
                class="mb-1 h-9 w-full object-cover"
              />
              {label}
            </button>
          )}
        </For>
      </div>
      <label class="mt-3 block text-sm">
        Nombre o alias · Opcional
        <input
          class="mt-1 h-11 w-full rounded-xl border border-line bg-raised px-3 text-base"
          maxlength="24"
          value={alias()}
          onInput={(e) => setAlias(e.currentTarget.value)}
        />
      </label>
      <div class="mt-3 flex gap-2">
        <button class="btn-ink h-12 flex-1" disabled={!file()} onClick={download}>
          Descargar PNG
        </button>
        <Show
          when={
            file() &&
            typeof navigator.share === 'function' &&
            navigator.canShare?.({ files: [file()!] })
          }
        >
          <button class="btn-quiet h-12 flex-1" onClick={share}>
            Compartir
          </button>
        </Show>
      </div>
      <p role="status" class="text-sm text-seal">
        {error()}
      </p>
    </Drawer>
  );
}
