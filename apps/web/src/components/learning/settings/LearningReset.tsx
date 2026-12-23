import { createSignal, Show } from 'solid-js';

/** Wipes the learning log and its caches. Only for development. */
export default function LearningReset(props: { onReset: () => void | Promise<void> }) {
  const [confirming, setConfirming] = createSignal(false);
  const [resetting, setResetting] = createSignal(false);
  const [message, setMessage] = createSignal('');
  const reset = async () => {
    if (resetting()) return;
    setResetting(true);
    try {
      await props.onReset();
      setMessage('Progreso de aprendizaje reiniciado.');
      setConfirming(false);
    } catch {
      setMessage('No se pudo reiniciar. El progreso sigue como estaba.');
    } finally {
      setResetting(false);
    }
  };
  return (
    <section class="sheet mt-5 p-4" aria-label="Desarrollo">
      <h2 class="font-semibold">Desarrollo</h2>
      <p class="mt-0.5 text-sm leading-snug text-ink-soft">Borra todas las respuestas guardadas en este dispositivo.</p>
      <Show when={confirming()} fallback={
        <button type="button" class="btn-quiet mt-2 h-11 px-4 text-sm" onClick={() => { setMessage(''); setConfirming(true); }}>Reiniciar progreso de aprendizaje</button>
      }>
        <p class="mt-2 text-sm text-ink-soft">No se puede deshacer. Guarda una copia antes si quieres conservarlo.</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button type="button" class="btn-ink h-11 px-4 text-sm" disabled={resetting()} onClick={() => void reset()}>Sí, reiniciar</button>
          <button type="button" class="btn-quiet h-11 px-4 text-sm" onClick={() => setConfirming(false)}>Cancelar</button>
        </div>
      </Show>
      <Show when={message()}><p role="status" class="mt-3 text-sm">{message()}</p></Show>
    </section>
  );
}
