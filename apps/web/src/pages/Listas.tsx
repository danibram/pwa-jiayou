import { Component, createSignal, For, onCleanup, Show } from 'solid-js';
import { captureListDownloadFailed, captureListsSelected } from '../analytics';
import Icon from '../components/Icon';
import TopBar from '../components/TopBar';
import { DEFAULT_LIST, hskLevelsOf, listLabel, type ListId } from '../data/lists';
import { learningSettings } from '../persistence/learningSettings';
import { studyList, studyLists } from '../stores/studyLists';
import { vocabularyStore } from '../stores/vocabularyStore';
import { applyListChoice, loadLevelWords } from '../utils/levelPacks';

interface ListasProps {
  onDone?: () => void;
  firstSession?: { limit: number; begin: (lists: ListId[], checkKnown: boolean) => void };
  onCancel?: () => void;
}

const Listas: Component<ListasProps> = (props) => {
  const [chosen, setChosen] = createSignal<ListId[]>([...vocabularyStore.state.selectedLists]);
  const [checkKnown, setCheckKnown] = createSignal(learningSettings.settings().checkKnown);
  const [loading, setLoading] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  const on = (id: ListId) => chosen().includes(id);
  /** "HSK 1", "HSK 1 y 2" or "3 listas", so the button says what it starts. */
  const startLabel = () => (chosen().length <= 2 ? listLabel(chosen()) : `${chosen().length} listas`);

  const toggle = (id: ListId) => {
    setFailed(false);
    const current = chosen();
    setChosen(current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  /** An empty Extra can be ticked to receive updates, but it alone gives nothing to study yet. */
  const hasWords = () => chosen().some((id) => (studyList(id)?.total ?? 0) > 0);

  const save = async () => {
    if (!hasWords() || loading()) return;
    const lists = chosen();
    if (props.firstSession) {
      setLoading(true);
      setFailed(false);
      try {
        await loadLevelWords(hskLevelsOf(lists));
      } catch {
        captureListDownloadFailed(lists);
        setFailed(true);
        setLoading(false);
        return;
      }
      if (!cancelled) props.firstSession.begin(lists, checkKnown());
      return;
    }
    captureListsSelected(lists, !props.onCancel);
    void applyListChoice(lists).catch(() => captureListDownloadFailed(lists));
    props.onDone?.();
  };

  return (
    <div class="screen">
      <Show when={props.onCancel}>
        <div class="animate-rise">
          <TopBar title="Palabras de Hoy" onBack={() => props.onCancel?.()} backLabel="Volver" />
        </div>
      </Show>
      <div class="min-h-0 flex-1 overflow-y-auto no-scrollbar pt-4">
        <h1 class="font-display text-[1.75rem] font-semibold leading-tight animate-rise [animation-delay:60ms]">¿Qué niveles quieres practicar?</h1>
        <p class="mt-2 text-sm leading-relaxed text-ink-soft animate-rise [animation-delay:90ms]">
          {props.onCancel
            ? 'Elige de qué niveles salen las palabras de Hoy. Puedes practicar caracteres de cualquier nivel.'
            : 'Marca uno o varios. Puedes empezar enseguida y cambiarlo cuando quieras en Opciones.'} Para descargar audios y trazos, ve a Opciones y elige "Usar sin internet".
        </p>
        <Show when={props.firstSession}>
          <button type="button" class="btn-ghost mt-1 h-11 underline" disabled={loading()} onClick={() => props.firstSession?.begin([DEFAULT_LIST], checkKnown())}>No sé mi nivel</button>
        </Show>
        <ul class="sheet mt-5 overflow-hidden px-4 animate-rise [animation-delay:140ms]" aria-label="Listas">
          {/* Extra shows even while empty: ticking it subscribes to the words that later releases add. */}
          <For each={studyLists()}>
            {(list) => {
              const words = list.total === 1 ? '1 palabra' : `${list.total} palabras`;
              const counts = list.total === 0 ? 'Sin palabras todavía. Llegan con las actualizaciones.' : words;
              return (
                <li class="border-t border-line first:border-t-0">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on(list.id)}
                    disabled={loading()}
                    onClick={() => toggle(list.id)}
                    class="flex min-h-11 w-full items-center gap-3 py-3 text-left"
                  >
                    <span
                      class="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2"
                      classList={{
                        'border-ink bg-ink text-paper': on(list.id),
                        'border-line bg-surface': !on(list.id),
                      }}
                      aria-hidden="true"
                    >
                      <Show when={on(list.id)}>
                        <Icon name="check" size={12} />
                      </Show>
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block font-medium">{list.title}</span>
                      <span class="block text-sm text-ink-soft tabular-nums">{counts}</span>
                    </span>
                  </button>
                </li>
              );
            }}
          </For>
        </ul>
      </div>
      <Show when={props.firstSession}>
        <label class="mt-3 flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" class="h-5 w-5 shrink-0 accent-jade" checked={checkKnown()} disabled={loading()} onChange={e => setCheckKnown(e.currentTarget.checked)} />
          Preguntarme si ya sé cada palabra nueva
        </label>
        <Show when={failed()}><p role="alert" class="text-sm text-seal">No se pudieron descargar las palabras. Cambia de nivel o vuelve a intentarlo.</p></Show>
      </Show>
      <Show when={!hasWords()}>
        <p class="mt-3 text-sm text-ink-soft">{chosen().length === 0 ? 'Marca al menos una lista para empezar.' : 'Extra aún no tiene palabras. Marca también un nivel HSK para empezar.'}</p>
      </Show>
      <button type="button" class="btn-ink mt-3 h-14 w-full shrink-0" disabled={!hasWords() || loading()} onClick={save}>
        {loading() ? 'Descargando palabras…' : failed() ? 'Reintentar' : (props.onCancel && !props.firstSession ? 'Guardar ' : 'Empezar con ') + startLabel()}
        <Show when={props.firstSession && hasWords() && !loading() && !failed()}>
          {' · '}{Math.min(props.firstSession!.limit, chosen().reduce((n, id) => n + (studyList(id)?.total ?? 0), 0))} palabras
        </Show>
      </button>
    </div>
  );
};

export default Listas;
