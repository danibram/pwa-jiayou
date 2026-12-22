import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import { registerSW } from 'virtual:pwa-register';
import { newerHostedDictionary } from '../utils/hostedDictionary';
import { waitForActivation } from '../utils/serviceWorker';

export default function UpdateNotice() {
  const [ready, setReady] = createSignal(false);
  const [dictionaryReady, setDictionaryReady] = createSignal(false);
  const [status, setStatus] = createSignal<'idle' | 'updating' | 'failed'>('idle');
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const [dismissed, setDismissed] = createSignal(false);
  let registration: ServiceWorkerRegistration | undefined;

  const update = registerSW({
    onNeedRefresh() { setDismissed(false); setReady(true); },
    onRegisteredSW(_url, value) { registration = value; },
  });

  const check = () => {
    if (document.visibilityState !== 'visible') return;
    registration?.update().catch(() => {});
    void newerHostedDictionary().then(setDictionaryReady);
  };
  const applyUpdate = async () => {
    if (status() === 'updating') return;
    setStatus('updating');
    deadline = setTimeout(() => setStatus('failed'), 10000);
    if (!ready() && dictionaryReady()) {
      window.location.reload();
      return;
    }
    const hadController = !!navigator.serviceWorker.controller;
    const waiting = registration?.waiting;
    try {
      await update(true);
      if (!hadController || !waiting) {
        if (waiting) await waitForActivation(waiting);
        window.location.reload();
      }
    } catch {
      clearTimeout(deadline);
      setStatus('failed');
    }
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  onMount(() => {
    void newerHostedDictionary().then(setDictionaryReady);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    timer = setInterval(check, 60 * 60 * 1000);
  });
  onCleanup(() => {
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('online', check);
    clearInterval(timer);
    clearTimeout(deadline);
  });

  return (<>
    <Show when={(ready() || dictionaryReady()) && !dismissed()}>
      <aside role="status" class="sheet fixed inset-x-4 bottom-[calc(var(--menu)+1rem)] z-50 mx-auto flex max-w-md flex-wrap items-center gap-3 p-4 text-ink">
        <div class="min-w-0 flex-1 basis-48">
          <p class="font-semibold">{ready() ? 'Hay una nueva versión' : 'Hay correcciones del diccionario'}</p>
          <p class="mt-1 text-sm text-ink-soft">La app se reiniciará. Termina tu sesión antes de actualizar.</p>
          <Show when={status() === 'failed'}><p class="mt-1 text-sm text-seal">La actualización tarda más de lo previsto. Puedes volver a intentarlo sin borrar tus datos.</p></Show>
        </div>
        <button type="button" class="btn-ink h-11 px-4 text-sm" disabled={status() === 'updating'} onClick={() => void applyUpdate()}>
          {status() === 'updating' ? 'Actualizando…' : status() === 'failed' ? 'Reintentar' : 'Actualizar'}
        </button>
        <button type="button" class="h-11 px-2 text-sm text-ink-soft" onClick={() => setDismissed(true)}>
          Más tarde
        </button>
      </aside>
    </Show>
    <Show when={(ready() || dictionaryReady()) && dismissed()}>
      <button type="button" class="btn-quiet fixed bottom-[calc(var(--menu)+1rem)] right-4 z-50 h-11 px-4 text-sm" onClick={() => setDismissed(false)}>
        Actualización disponible
      </button>
    </Show>
  </>);
}
