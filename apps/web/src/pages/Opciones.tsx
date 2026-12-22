import { Component, createSignal, Show } from 'solid-js';
import { listLabel } from '../data/lists';
import { vocabularyStore } from '../stores/vocabularyStore';
import { personalLists } from '../stores/personalLists';
import BetaFeedback from '../components/BetaFeedback';
import ThemeToggle from '../components/ThemeToggle';
import TopBar from '../components/TopBar';
import VoicePicker from '../components/VoicePicker';
import OfflineStatus from '../components/OfflineStatus';
import ProgressBackup from '../components/ProgressBackup';
import StudySettings from '../components/learning/settings/StudySettings';
import { useLearningStore } from '../components/LearningStoreContext';

interface OpcionesProps {
  onBack: () => void;
  onManageLists: () => void;
}

/** Settings: levels, study budgets, voice, offline use and the progress backup. Credits live in Acerca de. */
const Opciones: Component<OpcionesProps> = (props) => {
  const store = useLearningStore();
  const favorites = () => personalLists.favorites().length;
  const [scrolled, setScrolled] = createSignal(false);
  return (
    <div class="screen">
      <div class="animate-rise -mx-4 px-4" classList={{ 'border-b border-line': scrolled() }}>
        <TopBar title="Opciones" onBack={props.onBack} backLabel="Volver" right={<ThemeToggle />} />
      </div>
      <div
        class="-mx-4 -mb-[var(--edge)] min-h-0 flex-1 overflow-y-auto no-scrollbar px-4 pt-4 pb-8"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 4)}
      >
        <section aria-labelledby="plan-heading" class="sheet p-4 animate-rise [animation-delay:60ms]">
          <h2 id="plan-heading" class="font-display text-lg font-semibold">Mi plan</h2>
          <div class="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm">
            <span class="font-semibold">{listLabel(vocabularyStore.state.selectedLists)}</span>
            <span class="text-ink-soft">· {favorites()} {favorites() === 1 ? 'favorita' : 'favoritas'}</span>
          </div>
          <p class="mt-1 text-sm leading-relaxed text-ink-soft">
            Tu progreso se guarda en este navegador. Puedes añadir palabras a Favoritas desde Temas.
          </p>
          <button type="button" class="btn-quiet mt-3 h-11 px-4 text-sm" onClick={props.onManageLists}>
            Elegir niveles
          </button>
        </section>

        <div class="animate-rise [animation-delay:90ms]">
          <StudySettings newToday={store.newBudget().cap} onReset={() => store.resetLearningData()} />
        </div>

        <section class="sheet mt-5 p-4 animate-rise [animation-delay:120ms]">
          <h2 class="font-display text-lg font-semibold">Voz</h2>
          <p class="mt-1 text-sm leading-relaxed text-ink-soft">Fuente del botón de escuchar en palabras y caracteres. Entre paréntesis, lo que hace cada toque.</p>
          <div class="mt-3">
            <VoicePicker />
          </div>
        </section>

        <div class="animate-rise [animation-delay:180ms]">
          <OfflineStatus />
        </div>
        <div class="animate-rise [animation-delay:240ms]">
          <ProgressBackup />
        </div>
        <BetaFeedback />
        <Show when={import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1'}>
          <a class="btn-quiet mt-5 inline-flex h-11 items-center px-4 text-sm" href="/editor.html">Editor de contenidos</a>
        </Show>
      </div>
    </div>
  );
};

export default Opciones;
