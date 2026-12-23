import { createResource, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import Icon from './Icon';
import { downloadState, forgetStrokePack, saveStrokePack, saveStudyMedia, strokePrefix, strokeUrlsFor } from '../utils/levelPacks';
import { ensureDictionarySaved } from '../utils/hostedDictionary';
import { catalogLevels } from '../data/catalog';
import { contentVersionLabel } from '../data/contentVersion';
import { hskListId, listLabel } from '../data/lists';
import { vocabularyStore } from '../stores/vocabularyStore';

const levels = catalogLevels.filter(({ level }) => level > 1);
const size = (level: number) => (__STROKE_BYTES__[level] / 1e6).toFixed(1).replace('.', ',');
const [progress, setProgress] = createSignal('');
const [failure, setFailure] = createSignal('');
const [revision, setRevision] = createSignal(0);

async function changeStrokes(wanted: typeof levels, remove = false) {
  setFailure('');
  setProgress(remove ? 'Borrando trazos…' : 'Preparando descarga…');
  try {
    if (!remove) await ensureDictionarySaved();
    for (const { level } of wanted) {
      if (remove) await forgetStrokePack(level);
      else await saveStrokePack(level, (done, total) => setProgress(`HSK ${level} · ${done} de ${total} caracteres`));
    }
  } catch {
    setFailure('No se pudo terminar. Comprueba el espacio y la conexión y vuelve a intentarlo.');
  } finally {
    setProgress('');
    setRevision((value) => value + 1);
  }
}

async function inspectStorage() {
  try {
    if (!('caches' in window)) return null;
    const names = await caches.keys();
    const lists = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    // The stroke reader takes a copy from any cache, so all of them count.
    const paths = new Set(lists.flat().map((file) => new URL(file.url).pathname));
    const saved = levels.map(({ level }) => strokeUrlsFor(level).filter((path) => paths.has(path)).length);
    const kept = levels.map(({ level }) => names.some((name) => name.startsWith(strokePrefix(level))));
    const usage = await navigator.storage?.estimate?.().catch(() => undefined);
    const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
    return { saved, kept, usage: usage?.usage, waiting: !!registration?.waiting, installing: !!registration?.installing };
  } catch {
    return null;
  }
}

export default function OfflineStatus() {
  const [status, { refetch }] = createResource(revision, inspectStorage);
  const [workerState, setWorkerState] = createSignal('');
  const [canReopen, setCanReopen] = createSignal(false);
  let registration: ServiceWorkerRegistration | undefined;
  let worker: ServiceWorker | null = null;
  let disposed = false;
  const refresh = () => {
    setWorkerState(registration?.waiting ? 'ready' : registration?.installing ? 'installing' : '');
    refetch();
  };
  const workerChanged = () => {
    if (worker?.state === 'redundant' && !registration?.waiting) setWorkerState('failed');
    else refresh();
  };
  const watchWorker = () => {
    worker?.removeEventListener('statechange', workerChanged);
    worker = registration?.installing ?? null;
    worker?.addEventListener('statechange', workerChanged);
    refresh();
  };
  onMount(async () => {
    try {
      void navigator.serviceWorker?.ready?.then(() => {
        if (!disposed) setCanReopen(true);
      });
      const found = await navigator.serviceWorker?.getRegistration();
      if (disposed) return;
      registration = found;
      registration?.addEventListener('updatefound', watchWorker);
      watchWorker();
    } catch {
      setWorkerState('unavailable');
    }
  });
  onCleanup(() => {
    disposed = true;
    registration?.removeEventListener('updatefound', watchWorker);
    worker?.removeEventListener('statechange', workerChanged);
  });
  const updateLine = (waiting: boolean, installing: boolean) => {
    if (workerState() === 'failed') return 'No se pudo preparar la actualización. Vuelve a intentarlo con conexión.';
    if (workerState() === 'ready' || waiting) return 'Hay una versión nueva lista. Se usará al volver a abrir la app.';
    if (workerState() === 'installing' || installing) return 'Descargando una versión nueva…';
    return '';
  };
  return (
    <section class="sheet mt-2 p-4" aria-label="Usar sin internet">
      <p class="text-sm leading-relaxed text-ink-soft">No tienes que descargar nada. Las palabras, los audios y los trazos de los niveles que estudias se guardan solos.</p>
      <Show when={downloadState().state === 'downloading'}><p role="status" class="mt-2 text-sm">Guardando {listLabel(vocabularyStore.state.selectedLists)}{downloadState().total ? `, ${downloadState().done} de ${downloadState().total} archivos` : ''}…</p></Show>
      <Show when={downloadState().state === 'ready'}>
        <p role="status" class="mt-2 flex items-start gap-2 text-sm font-medium" classList={{ 'text-jade': canReopen() }}>
          <Show when={canReopen()}><Icon name="check" size={18} class="mt-px shrink-0" /></Show>
          {canReopen()
            ? `${listLabel(vocabularyStore.state.selectedLists)} ya funciona sin internet.`
            : `${listLabel(vocabularyStore.state.selectedLists)} está guardado, pero aún hace falta internet para abrir la app.`}
        </p>
      </Show>
      <Show when={downloadState().state === 'error'}>
        <p role="alert" class="mt-2 text-sm text-seal">No se pudo guardar todo. Sin internet te pueden faltar audios o trazos.</p>
        <button type="button" class="btn-quiet mt-2 h-11 px-4 text-sm" onClick={() => void saveStudyMedia()}>Volver a intentarlo</button>
      </Show>
      <Show when={!status.loading || status.latest} fallback={<p class="mt-1 text-sm text-ink-soft">Comprobando…</p>}>
        <Show when={status()} fallback={<p class="mt-1 text-sm text-ink-soft">Este navegador no deja ver qué hay guardado.</p>}>
          {(data) => <>
            <Show when={data().usage !== undefined}>
              <p class="mt-1 text-sm text-ink-soft">La app ocupa {((data().usage ?? 0) / 1024 / 1024).toFixed(0)} MB en este dispositivo.</p>
            </Show>
            <div class="mt-4 border-t border-line pt-4 text-sm">
              <h2 class="font-semibold">Trazos de niveles que no estudias</h2>
              <p class="mt-1 text-ink-soft">Es opcional. Sirve para ver cómo se escriben sus caracteres cuando no tengas internet. No descarga audios ni añade palabras a tus repasos.</p>
              <For each={levels}>{(row, index) => {
                const saved = () => data().saved[index()];
                const ready = () => saved() === row.count;
                /** The learner asked for these. A few strokes also stay from words of other levels. */
                const kept = () => data().kept[index()];
                const studied = () => vocabularyStore.isSelected(hskListId(row.level));
                return (
                  <div role="group" aria-label={`Trazos HSK ${row.level}`} class="mt-2 flex items-center justify-between gap-2">
                    <div>
                      <p class="font-medium">HSK {row.level}</p>
                      <p class="text-xs text-ink-soft">{studied() ? 'Lo estudias. Se guarda solo.'
                        : ready() ? `Guardado, ${row.count} caracteres`
                        : kept() ? `A medias, ${saved()} de ${row.count} caracteres`
                        : `${row.count} caracteres, ${size(row.level)} MB`}</p>
                    </div>
                    <Show when={!ready() && !studied()}>
                      <button type="button" class="btn-quiet ml-auto h-11 px-3 text-sm" disabled={!!progress()} onClick={() => void changeStrokes([row])}>
                        {kept() ? 'Reanudar' : 'Descargar'}
                      </button>
                    </Show>
                    <Show when={!studied() && kept()}>
                      <button type="button" class="h-11 px-2 text-seal" disabled={!!progress()} onClick={() => void changeStrokes([row], true)}>Borrar</button>
                    </Show>
                  </div>
                );
              }}</For>
              <Show when={levels.filter((row, i) => row.count !== data().saved[i] && !vocabularyStore.isSelected(hskListId(row.level))).length > 1}>
                <button type="button" class="btn-quiet mt-3 h-11 w-full text-sm" disabled={!!progress()} onClick={() => void changeStrokes(levels.filter(row => !vocabularyStore.isSelected(hskListId(row.level))))}>Descargar todos</button>
              </Show>
            </div>
            <Show when={progress()}><p role="status" class="mt-2 text-sm">{progress()}</p></Show>
            <Show when={failure()}><p role="alert" class="mt-2 text-sm text-seal">{failure()}</p></Show>
            <p class="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink-soft">{contentVersionLabel()}. Las correcciones del diccionario llegan solas cuando abres la app con internet.</p>
            <Show when={updateLine(!!data().waiting, !!data().installing)}>
              {(line) => <p role="status" class="mt-3 text-sm text-ink">{line()}</p>}
            </Show>
          </>}
        </Show>
      </Show>
    </section>
  );
}
