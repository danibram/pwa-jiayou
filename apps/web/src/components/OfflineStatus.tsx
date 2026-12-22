import { createResource, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { downloadState, forgetStrokePack, saveStrokePack, saveStudyMedia, strokePackName, strokeUrlsFor } from '../utils/levelPacks';
import { ensureDictionarySaved } from '../utils/hostedDictionary';
import { catalogLevels } from '../data/catalog';
import { contentVersionLabel } from '../data/contentVersion';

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
    const saved = levels.map(({ level }) => {
      const files = lists[names.indexOf(strokePackName(level))];
      if (!files) return 0;
      const paths = new Set(files.map((file) => new URL(file.url).pathname));
      return strokeUrlsFor(level).filter((path) => paths.has(path)).length;
    });
    const paths = [...new Set(lists.flat().map((request) => new URL(request.url).pathname))];
    const groups = [
      { label: 'Audios', paths: paths.filter((path) => path.includes('/audio/')) },
      { label: 'Trazos', paths: paths.filter((path) => path.includes('/strokes/')) },
      { label: 'Otros recursos', paths: paths.filter((path) => !path.includes('/audio/') && !path.includes('/strokes/')) },
    ];
    const usage = await navigator.storage?.estimate?.().catch(() => undefined);
    const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
    return { groups, saved, usage: usage?.usage, waiting: !!registration?.waiting, installing: !!registration?.installing };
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
    <section class="sheet mt-5 p-4">
      <h2 class="font-display text-lg font-semibold">Sin conexión</h2>
      <p class="mt-1 text-sm text-ink-soft">{contentVersionLabel()}. La app busca correcciones del diccionario cuando la abres con conexión.</p>
      <Show when={downloadState().state === 'downloading'}><p role="status" class="mt-2 text-sm">Descargando archivos {downloadState().total ? `${downloadState().done} de ${downloadState().total}` : 'de las listas'}…</p></Show>
      <Show when={downloadState().state === 'ready'}>
        <p role="status" class="mt-2 text-sm">{canReopen()
          ? 'Las listas seleccionadas están preparadas sin conexión.'
          : 'Listas guardadas. Aún necesitas conexión para abrir la app.'}</p>
      </Show>
      <Show when={downloadState().state === 'error'}>
        <p role="alert" class="mt-2 text-sm text-seal">No se pudieron guardar todos los archivos. Algunas funciones necesitan conexión.</p>
        <button type="button" class="btn-quiet mt-2 h-11 px-4 text-sm" onClick={() => void saveStudyMedia()}>Reintentar descarga</button>
      </Show>
      <Show when={!status.loading || status.latest} fallback={<p class="mt-1 text-sm text-ink-soft">Comprobando…</p>}>
        <Show when={status()} fallback={<p class="mt-1 text-sm text-ink-soft">Este navegador no deja ver qué hay guardado.</p>}>
          {(data) => <>
            <p class="mt-1 text-sm text-ink-soft">
              Funciona sin internet con lo que ya está guardado
              <Show when={data().usage !== undefined}> ({((data().usage ?? 0) / 1024 / 1024).toFixed(0)} MB)</Show>.
            </p>
            <ul class="mt-3 flex flex-wrap gap-2">
              <For each={data().groups.filter((group) => group.paths.length > 0)}>{(group) => (
                <li class="rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-soft">{group.label}</li>
              )}</For>
            </ul>
            <details class="mt-3 border-t border-line text-sm">
              <summary class="cursor-pointer py-3 font-medium">Descargar trazos por nivel</summary>
              <p class="text-ink-soft">El diccionario completo se guarda al abrir la app con conexión. HSK 1 ya incluye los trazos. Puedes guardar los demás sin cambiar lo que estudias.</p>
              <For each={levels}>{(row, index) => {
                const saved = () => data().saved[index()];
                const ready = () => saved() === row.count;
                return (
                  <div role="group" aria-label={`Trazos HSK ${row.level}`} class="mt-2 flex items-center justify-between gap-2">
                    <div>
                      <p>HSK {row.level} · {size(row.level)} MB</p>
                      <p class="text-xs text-ink-soft">{saved()} de {row.count} caracteres</p>
                    </div>
                    <Show when={!ready()}>
                      <button type="button" class="btn-quiet ml-auto h-11 px-3 text-sm" disabled={!!progress()} onClick={() => void changeStrokes([row])}>
                        {saved() ? 'Reanudar' : 'Descargar'}
                      </button>
                    </Show>
                    <Show when={saved()}>
                      <button type="button" class="h-11 px-2 text-seal" disabled={!!progress()} onClick={() => void changeStrokes([row], true)}>Borrar</button>
                    </Show>
                  </div>
                );
              }}</For>
              <Show when={levels.some((row, i) => row.count !== data().saved[i])}>
                <button type="button" class="btn-quiet mt-3 h-11 w-full text-sm" disabled={!!progress()} onClick={() => void changeStrokes(levels)}>Descargar todos los trazos</button>
              </Show>
            </details>
            <Show when={progress()}><p role="status" class="mt-2 text-sm">{progress()}</p></Show>
            <Show when={failure()}><p role="alert" class="mt-2 text-sm text-seal">{failure()}</p></Show>
            <Show when={updateLine(!!data().waiting, !!data().installing)}>
              {(line) => <p role="status" class="mt-3 text-sm text-ink">{line()}</p>}
            </Show>
          </>}
        </Show>
      </Show>
    </section>
  );
}
