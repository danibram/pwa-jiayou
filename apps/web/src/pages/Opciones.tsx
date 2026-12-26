import { Component, createSignal, Match, Show, Switch } from 'solid-js';
import { listLabel } from '../data/lists';
import { vocabularyStore } from '../stores/vocabularyStore';
import { personalLists } from '../stores/personalLists';
import BetaFeedback from '../components/BetaFeedback';
import ThemePicker from '../components/ThemePicker';
import TopBar from '../components/TopBar';
import VoicePicker from '../components/VoicePicker';
import OfflineStatus from '../components/OfflineStatus';
import { OptionGroup, OptionRow } from '../components/OptionRow';
import ProgressBackup from '../components/ProgressBackup';
import LearningReset from '../components/learning/settings/LearningReset';
import StudySettings from '../components/learning/settings/StudySettings';
import { useLearningStore } from '../components/LearningStoreContext';
import type { OptionsSection } from '../screen';
import { downloadState } from '../utils/levelPacks';
import { currentVoiceMode, rotateVoices, voices } from '../utils/speech';

interface OpcionesProps {
  /** The part with a page of its own on screen. Without it, the index. */
  section?: OptionsSection;
  onBack: () => void;
  onOpen: (section: OptionsSection) => void;
  onManageLists: () => void;
  onAbout: () => void;
}

const TITLES: Record<OptionsSection, string> = { voz: 'Voz', 'sin-internet': 'Usar sin internet', copia: 'Copia de seguridad' };
const OFFLINE = { idle: '', downloading: 'Guardando…', ready: 'Guardado', error: 'Incompleto' } as const;

/** Settings. Each row says its value, and what is rarely changed opens on its own page. */
const Opciones: Component<OpcionesProps> = (props) => {
  const store = useLearningStore();
  const favorites = () => personalLists.favorites().length;
  const [scrolled, setScrolled] = createSignal(false);
  return (
    <div class="screen">
      <div class="animate-rise -mx-4 px-4" classList={{ 'border-b border-line': scrolled() }}>
        <TopBar title={props.section ? TITLES[props.section] : 'Opciones'} onBack={props.onBack} backLabel="Volver" />
      </div>
      <Show when={props.section ?? 'index'} keyed>
        {(section) => (
          <div
            class="-mx-4 -mb-[var(--edge)] min-h-0 flex-1 overflow-y-auto no-scrollbar px-4 pb-8 animate-rise"
            onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 4)}
          >
            <Switch fallback={
              <>
                <OptionGroup title="Estudio">
                  <OptionRow title="Niveles" value={listLabel(vocabularyStore.state.selectedLists)} onOpen={props.onManageLists}
                    help={`De aquí salen tus palabras nuevas y tus repasos.${favorites() ? favorites() === 1 ? ' También entra tu favorita.' : ` También entran tus ${favorites()} favoritas.` : ''}`} />
                  <StudySettings newToday={store.newBudget().cap} />
                </OptionGroup>
                <OptionGroup title="Aspecto y sonido">
                  <div class="px-4 py-3">
                    <ThemePicker />
                    <p class="mt-2 text-sm leading-snug text-ink-soft">El automático cambia a la vez que tu dispositivo.</p>
                  </div>
                  <OptionRow title="Voz" value={rotateVoices() ? 'Alternar voces' : voices.find(voice => voice.id === currentVoiceMode())?.region} help="Quién habla al tocar el altavoz." onOpen={() => props.onOpen('voz')} />
                </OptionGroup>
                <OptionGroup title="Este dispositivo">
                  <OptionRow title="Usar sin internet" value={OFFLINE[downloadState().state]} help="Lo que estudias se guarda solo." onOpen={() => props.onOpen('sin-internet')} />
                  <OptionRow title="Copia de seguridad" help="Para no perder tu progreso al cambiar de móvil." onOpen={() => props.onOpen('copia')} />
                  <OptionRow title="Acerca de Jiāyóu" help="De dónde salen las palabras, las voces y los trazos." onOpen={props.onAbout} />
                </OptionGroup>
                <BetaFeedback />
                <Show when={import.meta.env.DEV}><LearningReset onReset={() => store.resetLearningData()} /></Show>
                <Show when={import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1'}>
                  <a class="btn-quiet mt-5 inline-flex h-11 items-center px-4 text-sm" href="/editor.html">Editor de contenidos</a>
                </Show>
              </>
            }>
              <Match when={section === 'voz'}><VoicePicker /></Match>
              <Match when={section === 'sin-internet'}><OfflineStatus /></Match>
              <Match when={section === 'copia'}><ProgressBackup /></Match>
            </Switch>
          </div>
        )}
      </Show>
    </div>
  );
};

export default Opciones;
