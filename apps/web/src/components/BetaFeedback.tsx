import { createSignal, Show } from 'solid-js';
import { readBetaReport } from '../utils/betaReport';
import { useLearningStore } from './LearningStoreContext';

export default function BetaFeedback() {
  const store = useLearningStore();
  const [open, setOpen] = createSignal(false);
  const [status, setStatus] = createSignal('');
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Resumen copiado.');
    } catch {
      setStatus('Copia el texto del recuadro.');
    }
  };

  return (
    <Show when={import.meta.env.VITE_PRIVATE_BETA === '1'}>
      <section class="mt-4 text-sm">
        <button type="button" class="btn-quiet h-11 w-full" aria-expanded={open()} onClick={() => { setOpen(!open()); setStatus(''); }}>
          {open() ? 'Cerrar comentario' : 'Enviar comentario'}
        </button>
        <Show when={open()}>
          <p class="mt-3">Responde a tu invitación y cuéntanos qué te ha costado. Si quieres, añade este resumen de tus primeros 14 días. Tú decides qué enviar.</p>
          <Show when={readBetaReport(store.events(), store.today())} fallback={<p class="mt-2">El resumen no está disponible en este navegador.</p>}>
            {text => <>
              <textarea aria-label="Resumen de la beta" class="mt-3 w-full rounded-tile border border-line bg-paper p-3" rows={6} readOnly value={text()} onFocus={e => e.currentTarget.select()} />
              <button type="button" class="btn-quiet mt-2 h-11 px-4" onClick={() => void copy(text())}>Copiar resumen</button>
              <Show when={status()}><p role="status" class="mt-2">{status()}</p></Show>
            </>}
          </Show>
        </Show>
      </section>
    </Show>
  );
}
