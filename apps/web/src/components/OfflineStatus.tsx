import { cachedFilePath } from '../utils/resourceFiles';
import { createResource, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import Icon from './Icon';
import { ensureOfflineApp, loadInstalledPacks, downloadLists, downloadVoices, downloadState, offlineSelection, forgetStrokePack, saveStrokePack, saveStudyMedia, strokePrefix, strokeUrlsFor } from '../utils/levelPacks';
import { mode, recordedVoices, savedExtraVoices, offlineVoices } from '../utils/voicePreferences';
import { catalogLevels } from '../data/catalog';
import { contentVersionLabel } from '../data/contentVersion';
import { listLabel, studyLists } from '../data/lists';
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
    if (!remove) await ensureOfflineApp(wanted.map(item => item.level));
    for (const { level } of wanted) {
      if (remove) await forgetStrokePack(level);
      else {
        await loadInstalledPacks([level]);
        await saveStrokePack(level, (done, total) => setProgress(`HSK ${level} · ${done} de ${total} caracteres`));
      }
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
    const saved = levels.map(({ level }) => strokeUrlsFor(level).filter((path) => paths.has(cachedFilePath(path))).length);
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
  const [chosen, setChosen] = createSignal(offlineSelection());
  const [extras, setExtras] = createSignal(savedExtraVoices());
  const selectedVoices = () => offlineVoices(extras());
  const downloading = () => downloadState().state === 'downloading';
  const busy = () => !!progress() || downloading();
  const sameChoice = () => chosen().join() === downloadLists().join() && selectedVoices().join() === downloadVoices().join();
  const save = async () => {
    if (busy() || !chosen().length) return;
    await saveStudyMedia(chosen(), undefined, extras());
    setRevision(value => value + 1);
  };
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
      <h2 class="font-display text-xl font-semibold">Descargas sin conexión</h2>
      <p class="mt-2 text-sm leading-relaxed text-ink-soft">Normalmente la app carga lo que abres. Elige qué guardar en este dispositivo para estudiar sin internet.</p>
      <fieldset class="mt-4" disabled={busy()}>
        <legend class="font-semibold">Palabras, audios y trazos</legend>
        <button type="button" class="btn-quiet my-1 min-h-11 px-2 text-sm" onClick={() => setChosen([...vocabularyStore.state.selectedLists])}>
          Seleccionar {listLabel(vocabularyStore.state.selectedLists)}
        </button>
        <For each={studyLists().filter(list => list.total > 0)}>{list => (
          <label class="flex min-h-11 cursor-pointer items-center gap-3 border-t border-line">
            <input type="checkbox" class="h-5 w-5 shrink-0 accent-jade" checked={chosen().includes(list.id)}
              onChange={event => {
                const ids = new Set(chosen());
                if (event.currentTarget.checked) ids.add(list.id);
                else ids.delete(list.id);
                setChosen(studyLists().map(item => item.id).filter(id => ids.has(id)));
              }} />
            <span class="flex-1 font-medium">{list.title}</span>
            <span class="text-sm text-ink-soft">{list.total} palabras</span>
          </label>
        )}</For>
      </fieldset>
      <fieldset class="mt-4" disabled={busy()}>
        <legend class="font-semibold">Voces sin conexión</legend>
        <p class="my-2 text-sm leading-relaxed text-ink-soft">
          {mode() === 'tts'
            ? 'Usas la voz del dispositivo. Para escucharla sin internet, instala una voz en chino en tu dispositivo.'
            : 'Incluimos la voz que elegiste en Opciones → Voz. Puedes añadir otras para usarlas sin internet.'}
        </p>
        <For each={recordedVoices}>{voice => (
          <label class="flex min-h-11 items-center gap-3 border-t border-line">
            <input type="checkbox" class="h-5 w-5 shrink-0 accent-jade" disabled={mode() === voice.id}
              checked={selectedVoices().includes(voice.id)}
              onChange={event => {
                const checked = event.currentTarget.checked;
                setExtras(ids => checked ? [...ids, voice.id] : ids.filter(id => id !== voice.id));
              }} />
            <span class="flex-1 font-medium">{voice.region}{voice.id === 'taiwan' ? ' · dos voces' : ''}</span>
            <Show when={mode() === voice.id}><span class="text-sm text-ink-soft">Tu voz</span></Show>
          </label>
        )}</For>
      </fieldset>
      <p class="mt-2 text-sm text-ink-soft">Descargar un nivel no lo añade a tus repasos. Desmarcar un nivel o una voz conserva lo que ya guardaste.</p>
      <button type="button" class="btn-ink mt-4 h-12 w-full" disabled={busy() || chosen().length === 0} onClick={() => void save()}>
        {downloading() ? 'Guardando…' : sameChoice() && downloadState().state === 'error' ? 'Reintentar descarga' : 'Descargar selección'}
      </button>
      <Show when={downloading()}>
        <p role="status" class="mt-2 text-sm">Guardando {listLabel(downloadLists())}{downloadState().total ? `, ${downloadState().done} de ${downloadState().total} archivos` : ''}… Puedes seguir estudiando con la app abierta.</p>
        <Show when={downloadState().total}><progress class="mt-2 w-full" max={downloadState().total} value={downloadState().done} /></Show>
      </Show>
      <Show when={sameChoice() && downloadState().state === 'ready'}>
        <p role="status" class="mt-2 flex items-center gap-2 text-sm font-medium" classList={{ 'text-jade': canReopen() }}>
          <Show when={canReopen()}><Icon name="check" size={18} class="shrink-0" /></Show>
          {canReopen()
            ? `Ya puedes estudiar ${listLabel(downloadLists())} sin internet.`
            : `Descarga de ${listLabel(downloadLists())} completa. Aún hace falta internet para abrir la app.`}
        </p>
      </Show>
      <Show when={sameChoice() && downloadState().state === 'error'}>
        <p role="alert" class="mt-2 text-sm text-seal">No se pudo guardar todo el contenido de {listLabel(downloadLists())}. Revisa la conexión y el espacio disponible. Al reintentar se descargará lo que falta.</p>
      </Show>
      <Show when={!status.loading || status.latest} fallback={<p class="mt-1 text-sm text-ink-soft">Comprobando…</p>}>
        <Show when={status()} fallback={<p class="mt-1 text-sm text-ink-soft">Este navegador no deja ver qué hay guardado.</p>}>
          {(data) => <>
            <Show when={data().usage !== undefined}>
              <p class="mt-1 text-sm text-ink-soft">La app ocupa {((data().usage ?? 0) / 1024 / 1024).toFixed(0)} MB en este dispositivo.</p>
            </Show>
            <div class="mt-4 border-t border-line pt-4 text-sm">
              <h2 class="font-semibold">Solo trazos</h2>
              <p class="mt-1 text-ink-soft">Guarda los trazos de un nivel sin descargar sus palabras ni sus audios.</p>
              <For each={levels}>{(row, index) => {
                const saved = () => data().saved[index()];
                const ready = () => saved() === row.count;
                /** The learner asked for these. A few strokes also stay from words of other levels. */
                const kept = () => data().kept[index()];
                return (
                  <div role="group" aria-label={`Trazos HSK ${row.level}`} class="mt-2 flex items-center justify-between gap-2">
                    <div>
                      <p class="font-medium">HSK {row.level}</p>
                      <p class="text-xs text-ink-soft">{ready() ? `Guardado, ${row.count} caracteres`
                        : kept() ? `A medias, ${saved()} de ${row.count} caracteres`
                        : `${row.count} caracteres, ${size(row.level)} MB`}</p>
                    </div>
                    <Show when={!ready()}>
                      <button type="button" class="btn-quiet ml-auto h-11 px-3 text-sm" disabled={busy()} onClick={() => void changeStrokes([row])}>
                        {kept() ? 'Reanudar' : 'Descargar'}
                      </button>
                    </Show>
                    <Show when={kept()}>
                      <button type="button" class="h-11 px-2 text-seal" disabled={busy()} onClick={() => void changeStrokes([row], true)}>Borrar</button>
                    </Show>
                  </div>
                );
              }}</For>
              <Show when={levels.filter((row, i) => row.count !== data().saved[i]).length > 1}>
                <button type="button" class="btn-quiet mt-3 h-11 w-full text-sm" disabled={busy()} onClick={() => void changeStrokes(levels.filter((row, i) => row.count !== data().saved[i]))}>Descargar todos los trazos</button>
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
