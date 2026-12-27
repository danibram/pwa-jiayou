import { Component, Show, createSignal } from 'solid-js';
import SegmentedPicker from '../../SegmentedPicker';
import { learningSettings as defaultStore, SESSION_SIZES, sessionSizeOf, type LearningSettingsStore, type SessionSize } from '../../../persistence/learningSettings';

const STEP = 5;
const MIN_NEW = 5;
const MAX_NEW = 30;

const SIZES: { value: SessionSize; label: string }[] = [
  { value: 'corta', label: 'Corta' },
  { value: 'normal', label: 'Normal' },
  { value: 'larga', label: 'Larga' },
];

interface StudySettingsProps {
  /** Defaults to the app's stored settings. */
  store?: LearningSettingsStore;
  /** Hoy's cap today, which is under the stored number while the pace grows. */
  newToday?: number;
}

/** How much to study: new words a day, how long a session is, and whether to ask before teaching. */
const StudySettings: Component<StudySettingsProps> = (props) => {
  const store = () => props.store ?? defaultStore;
  const settings = () => store().settings();
  const [saveFailed, setSaveFailed] = createSignal(false);
  const save = (patch: Parameters<LearningSettingsStore['update']>[0]) => setSaveFailed(!store().update(patch));

  const growing = () => settings().growPace && props.newToday !== undefined && props.newToday < settings().todayNewPerDay;
  const daily = () => (growing() ? props.newToday! : settings().todayNewPerDay);
  /** The whole day holds twice what Hoy teaches, so the river and Temas still have room after it. */
  const setDaily = (n: number) => save({ todayNewPerDay: n, newPerDay: n * 2 });
  const less = () => Math.max(MIN_NEW, (Math.ceil(daily() / STEP) - 1) * STEP);
  const more = () => Math.min(MAX_NEW, (Math.floor(daily() / STEP) + 1) * STEP);

  return (
    <>
      <div class="border-t border-line/70 px-4 py-3">
        <div class="flex items-center justify-between gap-3" role="group" aria-labelledby="new-words-title">
          <h3 id="new-words-title" class="font-semibold leading-tight">Palabras nuevas al día</h3>
          <div class="flex shrink-0 items-center gap-1">
            <button type="button" class="btn-quiet h-11 w-11 p-0 text-xl" aria-label="Menos palabras nuevas" disabled={daily() <= MIN_NEW} onClick={() => setDaily(less())}>−</button>
            <output class="w-9 text-center text-lg font-semibold tabular-nums" aria-live="polite">{daily()}</output>
            <button type="button" class="btn-quiet h-11 w-11 p-0 text-xl" aria-label="Más palabras nuevas" disabled={daily() >= MAX_NEW} onClick={() => setDaily(more())}>+</button>
          </div>
        </div>
        <p class="mt-1 text-sm leading-snug text-ink-soft">
          <Show when={growing()} fallback={<>Las que te enseña Hoy, en una o varias sesiones. Los repasos van aparte y salen primero. Contando el río y Explorar, el tope es {settings().newPerDay}.</>}>
            Subes poco a poco hasta {settings().todayNewPerDay} en tus primeros días de práctica. Si lo cambias, se queda fijo.
          </Show>
        </p>
      </div>
      <div class="border-t border-line/70 px-4 py-3">
        <h3 class="font-semibold leading-tight">Duración de la sesión</h3>
        <SegmentedPicker class="mt-2" label="Duración de la sesión" options={SIZES} value={sessionSizeOf(settings()) ?? ('' as SessionSize)} onChange={(size) => save(SESSION_SIZES[size])} />
        <p class="mt-2 text-sm leading-snug text-ink-soft">{settings().workLimit} tarjetas, hasta {settings().newPerSession} palabras nuevas. Se nota en la próxima sesión que empieces.</p>
      </div>
      <label class="flex cursor-pointer items-center gap-3 border-t border-line/70 px-4 py-3">
        <span class="min-w-0 flex-1">
          <span class="block font-semibold leading-tight">Preguntar si ya la sé</span>
          <span id="check-known-help" class="mt-0.5 block text-sm leading-snug text-ink-soft">Antes de enseñarte una palabra nueva. Útil si ya estudiabas chino.</span>
        </span>
        <input type="checkbox" role="switch" class="switch" aria-label="Preguntar si ya sé cada palabra nueva" aria-describedby="check-known-help" checked={settings().checkKnown}
          onChange={(event) => save({ checkKnown: event.currentTarget.checked })} />
      </label>
      <Show when={saveFailed()}>
        <p role="status" class="border-t border-line/70 px-4 py-3 text-sm">No se pudo guardar en este dispositivo. El cambio vale hasta que cierres la app.</p>
      </Show>
    </>
  );
};

export default StudySettings;
