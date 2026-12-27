import { Component, JSX, Match, Show, Switch } from 'solid-js';
import Icon from '../Icon';
import RiceGrid from '../RiceGrid';
import SessionProgress from '../SessionProgress';
import InkSplash from './InkSplash';
import type { LearningSessionActions, LearningSessionView } from './types';

interface LearningSessionShellProps {
  view: LearningSessionView;
  actions: LearningSessionActions;
  /** Shown over the progress line, for example "Palabra nueva" or the topic. */
  note?: string;
  streak?: number;
  /** The card, usually `<LearningCard>`. Shown while a card is on screen, saving or failing to save. */
  children: JSX.Element;
  /** What a finished session shows. The summary package fills it. */
  finished?: JSX.Element;
  /**
   * Leaves the session from the progress row, an arrow with no text, so the card gets the room a
   * title bar would take. Everything answered stays saved. The page then shows no top bar on cards.
   */
  onBack?: () => void;
}

/** The write failed. A retryable error offers to try again; the answer stays on screen meanwhile. */
const StorageError: Component<{ view: LearningSessionView; actions: LearningSessionActions }> = (props) => (
  <Show when={props.view.state === 'error' && props.view.error}>{(error) => (
    <div role="alert" class="mt-1 rounded-xl bg-seal-soft/60 px-4 py-3 text-center">
      <p class="text-sm text-seal">No se pudo guardar el progreso en este dispositivo.</p>
      <Show when={error().message}><p class="mt-1 text-xs text-ink-soft">{error().message}</p></Show>
      <Show when={error().retryable} fallback={
        <p class="mt-1 text-xs text-ink-soft">Tu última respuesta no se ha guardado. Vuelve a abrir la sesión más tarde.</p>
      }>
        <button type="button" class="btn-ink mt-2 h-11 w-full" onClick={() => props.actions.retry()}>Reintentar</button>
      </Show>
    </div>
  )}</Show>
);

/**
 * The frame around a session: progress, pause, undo of the last answer, a saving indicator and the
 * storage error with its retry. Leaving keeps what was answered; there is no discard.
 */
const LearningSessionShell: Component<LearningSessionShellProps> = (props) => {
  const onCard = () => ['presenting', 'feedback', 'saving', 'error'].includes(props.view.state) && !!props.view.selection;
  const canUndo = () => props.view.canUndo && props.view.state !== 'saving';
  const done = () => props.view.position + (props.view.feedback ? 1 : 0);
  const left = () => props.view.words?.left ?? Math.max(0, props.view.total - done());
  const unit = () => props.view.words ? 'palabra' : 'tarjeta';
  const pause = () => (
    <button
      type="button"
      class="btn-ghost h-11 w-11 shrink-0"
      aria-label="Pausar la sesión"
      disabled={props.view.state === 'saving'}
      onClick={() => props.actions.pause()}
    ><Icon name="pause" size={18} /></button>
  );

  return (<>
    {/* Outside the frame, whose own movement would drag it. A run read from a stored session is not a right answer. */}
    <Show when={props.view.state !== 'loading'}><InkSplash streak={props.streak ?? 0} /></Show>
    <div class="flex min-h-0 flex-1 flex-col pt-1 animate-rise [animation-delay:60ms]">
      <Switch>
        <Match when={props.view.state === 'loading'}>
          <div class="m-auto text-center" role="status">
            <RiceGrid class="mx-auto h-16 w-16 text-ink-faint" />
            <p class="mt-3 text-sm text-ink-soft">Preparando la sesión…</p>
          </div>
        </Match>
        <Match when={props.view.state === 'paused'}>
          <div class="m-auto max-w-[18rem] text-center">
            <p class="font-display text-2xl font-semibold">Sesión en pausa</p>
            <p class="mt-2 text-sm text-ink-soft">{left() === 0 ? 'Ya puedes ver el resumen.' : left() === 1 ? `Te queda 1 ${unit()}.` : `Te quedan ${left()} ${unit()}s.`}</p>
            <Show when={done() > 0}>
              <p class="mt-2 text-sm text-jade">Tus respuestas ya están guardadas.</p>
            </Show>
            <button type="button" class="btn-ink mt-6 h-12 w-full px-8" onClick={() => props.actions.resume()}>Seguir</button>
            <Show when={props.onBack}>
              <button type="button" class="btn-ghost mt-2 h-11 w-full" onClick={() => props.onBack?.()}>Salir y continuar luego</button>
            </Show>
          </div>
        </Match>
        <Match when={props.view.state === 'finished'}>{props.finished}</Match>
        <Match when={props.view.state === 'error' && !props.view.selection}>
          <div class="m-auto w-full max-w-[18rem]"><StorageError view={props.view} actions={props.actions} /></div>
        </Match>
        <Match when={onCard()}>
          <div class="flex items-center gap-1">
            <Show when={props.onBack}>
              <button type="button" class="btn-ghost -ml-2 h-11 w-11 shrink-0" aria-label="Volver" onClick={() => props.onBack?.()}>
                <Icon name="back" size={20} />
              </button>
            </Show>
            <Show when={!props.onBack}>{pause()}</Show>
            <div class="min-w-0 flex-1 px-1">
              <SessionProgress words={props.view.words} done={props.view.words?.done ?? done()} left={left()} streak={props.streak} note={props.note} />
            </div>
            <Show when={props.onBack}>{pause()}</Show>
            <button
              type="button"
              class="btn-ghost -mr-2 h-11 w-11 shrink-0"
              aria-label="Deshacer la última respuesta"
              disabled={!canUndo()}
              onClick={() => props.actions.undoLast()}
            ><Icon name="undo" size={18} /></button>
          </div>
          {props.children}
          {/* Takes no height, so the actions sit on the screen's bottom padding; the note shows in it. */}
          <div class="relative h-0 text-center">
            <Show when={props.view.state === 'saving'}>
              <p role="status" class="absolute inset-x-0 top-0.5 text-xs leading-4 text-ink-soft">Guardando…</p>
            </Show>
          </div>
          <StorageError view={props.view} actions={props.actions} />
        </Match>
      </Switch>
    </div>
  </>);
};

export default LearningSessionShell;
