import Account, { AccountLinks, type AccountMode } from '../account/AccountPanel';
import { accountsEnabled, restoredPlan, signedIn } from '../account/account';
import { createEffect, createSignal, Match, onCleanup, onMount, Show, Switch } from 'solid-js';
import { captureListDownloadFailed, captureListsSelected, captureWelcome } from '../analytics';
import { useLearningStore } from '../components/LearningStoreContext';
import ProgressBackup from '../components/ProgressBackup';
import RiceGrid from '../components/RiceGrid';
import TopBar from '../components/TopBar';
import { DEFAULT_LIST, type ListId } from '../data/lists';
import { learningSettings } from '../persistence/learningSettings';
import { applyListChoice } from '../utils/levelPacks';
import Listas from './Listas';

export const FIRST_WORDS = 5;

export default function Welcome(props: { onFinish: (study: boolean) => void }) {
  const store = useLearningStore();
  const safariTab = import.meta.env.VITE_PRIVATE_BETA === '1' &&
    'standalone' in navigator && navigator.standalone === false;
  const [accountMode, setAccountMode] = createSignal<AccountMode>('login');
  const [step, setStep] = createSignal<'checking' | 'start' | 'account' | 'levels' | 'import' | 'error'>('checking');
  let closed = false;
  onCleanup(() => { closed = true; });

  const checkProfile = async () => {
    setStep('checking');
    try {
      const existing = store.events().length > 0 || (await store.activeSessions()).length > 0;
      if (closed) return;
      if (existing) return props.onFinish(false);
      captureWelcome('started');
      setStep('start');
    } catch {
      setStep('error');
    }
  };
  onMount(() => void checkProfile());

  createEffect(() => {
    if (signedIn && step() === 'start' && (store.events().length || restoredPlan())) props.onFinish(false);
  });

  const begin = (lists: ListId[], checkKnown = learningSettings.settings().checkKnown) => {
    learningSettings.update({ growPace: true, checkKnown });
    captureListsSelected(lists, true);
    void applyListChoice(lists).catch(() => captureListDownloadFailed(lists));
    captureWelcome('completed');
    props.onFinish(true);
  };

  return (
    <Switch>
      <Match when={step() === 'checking'}><p role="status" class="m-auto">Abriendo tu progreso…</p></Match>
      <Match when={step() === 'error'}>
        <div class="screen justify-center text-center">
          <p role="alert">No se pudo leer tu sesión guardada.</p>
          <button type="button" class="btn-ink mt-4 h-12" onClick={checkProfile}>Reintentar</button>
        </div>
      </Match>
      <Match when={step() === 'account'}>
        <div class="screen overflow-y-auto">
          <TopBar title="Cuenta" onBack={() => setStep('start')} />
          <div class="sheet mx-auto mt-2 w-full max-w-sm p-5"><Account initialMode={accountMode()} /></div>
          <button type="button" class="btn-ghost mt-3 h-12" onClick={() => setStep('start')}>Seguir sin cuenta</button>
        </div>
      </Match>
      <Match when={step() === 'levels'}>
        <Listas firstSession={{ limit: FIRST_WORDS, begin }} onCancel={() => setStep('start')} />
      </Match>
      <Match when={step() === 'import'}>
        <div class="screen overflow-y-auto">
          <TopBar title="Importar progreso" onBack={() => setStep('start')} />
          <ProgressBackup onImported={() => { captureWelcome('completed'); props.onFinish(false); }} />
        </div>
      </Match>
      <Match when={step() === 'start'}>
        <div class="screen overflow-y-auto">
          <header class="flex items-center gap-2 pt-3 font-semibold">
            <img src="/icon.svg" alt="" class="h-9 w-9 rotate-[-3deg] rounded-tile" /> Jiāyóu
          </header>
          <main class="mx-auto my-auto w-full max-w-sm py-6 text-center animate-rise">
            <div class="[container-type:inline-size]">
              <div class="word-row flex items-center justify-center" style={{ '--n': 2, '--tallest': accountsEnabled ? 'max(6rem, 19dvh)' : 'max(6rem, 30dvh)' }} lang="zh-CN">
                {['你', '好'].map(char => (
                  <span class="word-cell relative flex items-center justify-center" style={{ width: 'var(--side)', height: 'var(--side)' }}>
                    <RiceGrid class="word-grid absolute inset-0 h-full w-full" frame={false} />
                    <span class="word-glyph relative font-hanzi leading-none">{char}</span>
                  </span>
                ))}
              </div>
            </div>
            <p class="mt-3 text-sm text-ink-soft">nǐ hǎo · hola</p>
            <h1 class="mt-6 text-balance font-display text-3xl font-semibold">Tus primeras palabras en chino</h1>
            <p class="mx-auto mt-3 max-w-xs text-balance text-ink-soft">Hoy aprenderás cinco palabras. Cuando vuelvas, repasaremos las que te toquen.</p>
            {safariTab && (
              <p class="mt-4 rounded-tile bg-jade-soft p-3 text-left text-sm leading-relaxed">
                Si vas a usar el icono de inicio, pulsa Compartir y elige "Añadir a pantalla de inicio" antes de empezar. Abre Jiāyóu desde el icono y vuelve a entrar. Safari guarda el progreso por separado.
              </p>
            )}
            <button type="button" class="btn-ink mt-6 h-14 w-full" onClick={() => begin([DEFAULT_LIST])}>Empezar con 5 palabras</button>
            <button type="button" class="btn-quiet mt-3 h-12 w-full" onClick={() => setStep('levels')}>Ya estudio chino</button>
          </main>
          <footer class="mx-auto max-w-xs text-center text-sm text-ink-soft">
            <Show when={accountsEnabled} fallback={<p>Tu progreso se guarda en este navegador. Puedes guardar una copia en Opciones.</p>}>
              <Show when={!signedIn} fallback={<Account />}>
                <p>Puedes empezar sin cuenta. Tus listas y tu progreso se guardarán en este navegador y pasarán a tu cuenta cuando entres.</p>
                <AccountLinks open={mode => { setAccountMode(mode); setStep('account'); }} />
              </Show>
            </Show>
            <button type="button" class="btn-ghost h-12 underline underline-offset-4" onClick={() => setStep('import')}>Importar progreso</button>
          </footer>
        </div>
      </Match>
    </Switch>
  );
}
