import { Show } from 'solid-js';
import type { RiverStart } from '../../utils/riverStart';
import { roundLine } from '../../utils/studyRound';

const label = (start: RiverStart, started: boolean): { action: string; detail?: string } => {
  const verb = started ? 'Seguir en' : 'Empezar';
  switch (start.kind) {
    case 'halfway': return { action: 'Seguir donde lo dejaste', detail: `${start.title} · ${start.left === 1 ? 'queda 1 palabra' : `quedan ${start.left} palabras`}` };
    case 'today': return { action: start.round.due ? 'Repasar' : start.water ? `${verb} HSK ${start.water.level}` : 'Aprender', detail: roundLine(start.round, start.due) };
    case 'round': return { action: `${verb} HSK ${start.water.level}`, detail: roundLine(start.round) };
    case 'review-all': return { action: 'Repasar todo', detail: 'Has visto todas tus palabras' };
    case 'missing': return { action: 'Bajar tus palabras' };
  }
};

/** The one button of the river page, and a line about the day over it. */
export default function StepPanel(props: { start: RiverStart; /** Whether the learner has met words of its level. */ started: boolean; line?: string; resting: boolean; alert?: { text: string; onRetry: () => void }; onGo: () => void }) {
  const text = () => label(props.start, props.started);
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
      <button type="button" class={`${props.resting ? 'btn-quiet' : 'btn-ink'} h-16 w-full flex-col gap-0.5`} aria-label={[text().action, text().detail].filter(Boolean).join(', ')} onClick={() => props.onGo()}>
        <span class="font-display text-[1.25rem] font-normal leading-tight">{text().action}</span>
        <Show when={text().detail}>{(detail) => <span class="font-sans text-sm font-normal leading-tight opacity-85">{detail()}</span>}</Show>
      </button>
    </div>
  );
}
