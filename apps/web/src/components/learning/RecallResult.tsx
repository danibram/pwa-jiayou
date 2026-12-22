import { createMemo, Show } from 'solid-js';
import { leadSense } from '@jiayou/content';
import { wordIdOf } from '@jiayou/learning/items';
import { recallSummary, type FirstRecall } from '@jiayou/learning/progress';
import { addLocalDays } from '@jiayou/learning/scheduler';
import type { LocalDay } from '@jiayou/learning/types';
import { findWord } from '../../data/vocabulary';

interface Props {
  rows: readonly FirstRecall[];
  today: LocalDay;
  weekly?: boolean;
  empty?: string;
}

export default function RecallResult(props: Props) {
  const score = createMemo(() => recallSummary(props.rows, props.weekly ? props.today : undefined));
  const recovered = createMemo(() => {
    const start = addLocalDays(props.today, -6);
    const row = [...props.rows].reverse().find(r => r.recoveredFrom && (!props.weekly || (r.localDay >= start && r.localDay <= props.today)));
    if (!row) return;
    const word = findWord(wordIdOf(row.itemId) ?? '');
    if (!word) return;
    const yesterday = row.localDay === props.today && row.recoveredFrom === addLocalDays(props.today, -1);
    return { word, yesterday };
  });
  return (
    <Show when={score().total || props.empty}>
      <section class="mt-4 rounded-tile bg-jade-soft p-4 text-left" aria-label="Recuerdo a la primera">
        <h2 class="eyebrow">{props.weekly ? 'Últimos 7 días' : 'En esta sesión'}</h2>
        <Show when={score().total} fallback={<p class="mt-2 text-sm">{props.empty}</p>}>
          <p class="mt-2 font-display text-2xl font-semibold tabular-nums">{score().recalled} de {score().total} {score().total === 1 ? 'repaso' : 'repasos'}</p>
          <p class="mt-1 text-sm leading-relaxed">Según tu autoevaluación, recordaste el significado a la primera y sin pistas en {score().recalled} {score().recalled === 1 ? 'ocasión' : 'ocasiones'}.</p>
          <Show when={recovered()}>{(hit) => (
            <p class="mt-3 border-t border-jade/25 pt-3 text-sm">
              {hit().yesterday ? 'Ayer' : 'La última vez'} te costó <span class="font-hanzi text-xl" lang="zh-CN">{hit().word.simplified}</span>, "{leadSense(hit().word.senses)}". Esta vez la recordaste sin pistas.
            </p>
          )}</Show>
        </Show>
      </section>
    </Show>
  );
}
