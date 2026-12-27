import { For, Show } from 'solid-js';
import { characterFilters, type CharacterFilter } from '../screen';

const labels: Record<CharacterFilter, string> = {
  all: 'Todos', ear: 'Solo de oído', memory: 'De memoria', mastered: 'Dominados', weak: 'Te cuestan',
};

const help: Record<CharacterFilter, string> = {
  all: 'Toca un carácter para escucharlo, ver su ficha o escribirlo.',
  ear: 'Los reconociste de oído sin pistas, pero aún no los has escrito de memoria en un repaso.',
  memory: 'Los escribiste sin pistas en un repaso. Incluye los que ya dominas.',
  mastered: 'Tus repasos indican que recuerdas cómo escribirlos durante al menos tres semanas.',
  weak: 'Estos caracteres te costaron en los últimos repasos de escritura.',
};

export default function CharacterProgress(props: {
  counts: Record<CharacterFilter, number>;
  filter: CharacterFilter;
  onChange: (filter: CharacterFilter) => void;
}) {
  const hasWeak = () => props.counts.weak > 0 || props.filter === 'weak';
  return (
    <>
      <div role="group" aria-label="Filtrar caracteres" class="mt-2 grid shrink-0 border-y border-line"
        classList={{ 'grid-cols-4': !hasWeak(), 'grid-cols-5 [@media(max-width:359px)]:[&>button]:text-[0.6875rem]': hasWeak() }}>
        <For each={characterFilters}>{key => (
          <Show when={key !== 'weak' || hasWeak()}>
            <button type="button" aria-pressed={props.filter === key}
              class="flex flex-col items-center gap-1 border-b-2 border-transparent py-2 text-xs leading-tight text-ink-soft aria-pressed:border-jade aria-pressed:text-jade"
              onClick={() => props.onChange(key)}>
              <span class="text-xl font-semibold leading-none tabular-nums">{props.counts[key]}</span>
              {labels[key]}
            </button>
          </Show>
        )}</For>
      </div>
      <p class="mt-2 text-sm leading-snug text-ink-soft [@media(max-height:600px)]:sr-only" role="status">{help[props.filter]}</p>
    </>
  );
}
