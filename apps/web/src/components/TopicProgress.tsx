import { Component } from 'solid-js';

/** The Home taxonomy. Every page names a status with these words and these dots. Only words can be `recalled`. */
export type StudyStatus = 'new' | 'learning' | 'recalled' | 'mastered';

export const statusWord = (status: StudyStatus, feminine: boolean, count = 1) => {
  const many = count !== 1;
  if (status === 'learning') return feminine ? (many ? 'vistas' : 'vista') : 'aprendiendo';
  if (status === 'recalled') return many ? 'recordadas' : 'recordada';
  if (status === 'mastered') return feminine ? (many ? 'dominadas' : 'dominada') : many ? 'dominados' : 'dominado';
  return feminine ? (many ? 'nuevas' : 'nueva') : many ? 'nuevos' : 'nuevo';
};

const DOT: Record<StudyStatus, string> = {
  new: 'bg-line',
  learning: 'bg-gold/45',
  recalled: 'bg-gold',
  mastered: 'bg-jade',
};

export const StatusDot: Component<{ status: StudyStatus }> = (props) => (
  <span class={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT[props.status]}`} aria-hidden="true" />
);

/** A single status with its dot, as the word sheet and the cards show it. */
export const StatusTag: Component<{ status: StudyStatus; feminine: boolean; class?: string }> = (props) => (
  <span class={`inline-flex items-center gap-1.5 text-sm text-ink-soft ${props.class ?? ''}`}>
    <StatusDot status={props.status} />
    <span class="first-letter:uppercase">{statusWord(props.status, props.feminine)}</span>
  </span>
);

export interface TopicCounts {
  total: number;
  /** Words recalled so far, in Hoy or in any list. */
  recalled: number;
  /** Words seen, the recalled ones included. */
  met: number;
}

const pct = (part: number, total: number) => (total ? (part / total) * 100 : 0);

/** Thin line under a group, with its recalled words and then the ones only seen. */
export const TopicBar: Component<{ counts: TopicCounts; class?: string }> = (props) => (
  <span class={`flex h-1 overflow-hidden rounded-full bg-line/70 ${props.class ?? ''}`} aria-hidden="true">
    <span class="h-full bg-gold" style={{ width: `${pct(props.counts.recalled, props.counts.total)}%` }} />
    <span class="h-full bg-gold/45" style={{ width: `${pct(props.counts.met - props.counts.recalled, props.counts.total)}%` }} />
  </span>
);

/** "37 palabras, sin empezar", "37 palabras, 4 vistas" or "12 de 37 recordadas". */
export const topicCountsLine = ({ total, recalled, met }: TopicCounts) => {
  const words = `${total} ${total === 1 ? 'palabra' : 'palabras'}`;
  if (met === 0) return `${words}, sin empezar`;
  if (recalled === 0) return `${words}, ${met} ${met === 1 ? 'vista' : 'vistas'}`;
  if (recalled === total) return total === 1 ? '1 palabra, recordada' : `${words}, todas recordadas`;
  return `${recalled} de ${total} recordadas`;
};
