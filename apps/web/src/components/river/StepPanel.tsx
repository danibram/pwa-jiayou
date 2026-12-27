import { Show } from 'solid-js';
import Icon from '../Icon';
import type { RiverStart, WritingStart } from '../../utils/riverStart';
import { remainingWords, roundLine } from '../../utils/studyRound';

const label = (start: RiverStart, started: boolean, writing?: WritingStart): { action: string; detail?: string } => {
  if (writing?.primary) return {
    action: writing.resume ? 'Continuar trazos' : 'Repasar trazos',
    detail: writing.resume ? 'Sigue donde lo dejaste' : characters(writing.due),
  };
  const verb = started ? 'Seguir en' : 'Empezar';
  switch (start.kind) {
    case 'halfway': return { action: 'Seguir donde lo dejaste', detail: `${start.title} · ${remainingWords(start.left)}` };
    case 'today': return { action: start.round.due ? 'Repasar palabras' : start.water ? `${verb} HSK ${start.water.level}` : 'Aprender', detail: roundLine(start.round, start.due) };
    case 'round': return { action: `${verb} HSK ${start.water.level}`, detail: roundLine(start.round) };
    case 'review-all': return { action: 'Repasar todo', detail: 'Has visto todas tus palabras' };
    case 'missing': return { action: 'Bajar tus palabras' };
  }
};

const characters = (due: number) => due === 1 ? '1 carácter' : `${due} caracteres`;

interface StepProps {
  start: RiverStart;
  /** Whether the learner has met words of its level. */
  started: boolean;
  line?: string;
  resting: boolean;
  alert?: { text: string; onRetry: () => void };
  writing?: WritingStart;
  onWrite: (target: WritingStart['target']) => void;
  onGo: () => void;
  onBrief?: () => void;
}

export default function StepPanel(props: StepProps) {
  const text = () => label(props.start, props.started, props.writing);
  const primary = () => props.writing?.primary ? props.onWrite(props.writing.target) : props.onGo();
  return (
    <div class="animate-rise text-center">
      <Show when={props.alert} fallback={
        <Show when={props.line}><p class="mb-2.5 text-[0.9375rem] leading-snug text-balance">{props.line}</p></Show>
      }>{(alert) => (
        <p role="alert" class="mb-1 text-sm leading-snug text-seal text-balance">
          {alert().text}{' '}
          <button type="button" class="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4" onClick={() => alert().onRetry()}>Reintentar</button>
        </p>
      )}</Show>
      <div class="mb-1.5 flex flex-wrap items-center justify-center gap-x-2 text-sm empty:hidden min-[360px]:text-[0.9375rem]">
        <Show when={!props.writing?.primary && props.writing}>{(writing) => (
          <button type="button" class="btn-ghost h-11 gap-1 px-1" onClick={() => props.onWrite(writing().target)}>
            <Icon name="inkBrush" size={18} />
            {writing().resume ? 'Continuar trazos' : `Repasar ${characters(writing().due)}`}
            <Show when={!props.onBrief}><Icon name="next" size={14} /></Show>
          </button>
        )}</Show>
        <Show when={props.onBrief}>
          <Show when={props.writing}><span class="h-4 w-px bg-ink/25" aria-hidden="true" /></Show>
          <button type="button" class="btn-ghost h-11 gap-1 px-1" aria-description="Una sesión de palabras más corta. Podrás continuar después." onClick={() => props.onBrief?.()}>
            Ronda breve <Show when={!props.writing}><Icon name="next" size={14} /></Show>
          </button>
        </Show>
      </div>
      <button type="button" class={`${props.resting ? 'btn-quiet' : 'btn-ink'} h-16 w-full flex-col gap-0.5`} aria-label={[text().action, text().detail].filter(Boolean).join(', ')} onClick={primary}>
        <span class="font-display text-[1.25rem] font-normal leading-tight">{text().action}</span>
        <Show when={text().detail}>{(detail) => <span class="font-sans text-sm font-normal leading-tight opacity-85">{detail()}</span>}</Show>
      </button>
    </div>
  );
}
