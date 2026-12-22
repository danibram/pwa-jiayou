import { createMemo, For, Show, type Component } from 'solid-js';
import type { Section } from '../screen';
import Icon, { type IconName } from './Icon';
import { useLearningStore } from './LearningStoreContext';

const SECTIONS: { id: Section; title: string; icon: IconName }[] = [
  { id: 'hoy', title: 'Hoy', icon: 'landscape' },
  { id: 'temas', title: 'Temas', icon: 'sprout' },
  { id: 'trazos', title: 'Trazos', icon: 'inkBrush' },
  { id: 'buscar', title: 'Buscar', icon: 'search' },
];

const SectionMenu: Component<{ active?: Section; onOpen: (section: Section) => void }> = (props) => {
  const store = useLearningStore();
  /** From the plan a Trazos session would build now, so the badge never promises more than the session gives. */
  const strokesDue = createMemo(() => (store.ready() ? store.previewPlan('strokes')?.counts.scheduled ?? 0 : 0));
  return (
    <nav class="section-menu" aria-label="Secciones">
      <div class="grid h-full grid-cols-4 gap-1 rounded-[1.375rem] border border-line/70 bg-surface p-1 shadow-lift">
        <For each={SECTIONS}>{(section) => {
          const due = () => (section.id === 'trazos' ? strokesDue() : 0);
          return (
            <button
              type="button"
              class="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.0625rem] text-[0.8125rem] leading-tight transition-colors duration-200 ease-out active:scale-[0.97]"
              classList={{
                'bg-line/60 font-semibold text-ink dark:bg-line dark:text-gold-deep': props.active === section.id,
                'font-medium text-ink-soft': props.active !== section.id,
              }}
              aria-current={props.active === section.id ? 'page' : undefined}
              aria-label={due() ? `${section.title}, ${due()} por repasar` : undefined}
              onClick={() => props.onOpen(section.id)}
            >
              <span class="relative">
                <Icon name={section.icon} size={24} />
                <Show when={due()}>
                  <span class="absolute -right-3.5 -top-1 min-w-[1.125rem] rounded-full bg-action px-1 text-center text-[0.6875rem] font-semibold leading-[1.125rem] tabular-nums text-on-action">
                    {due() > 99 ? '99+' : due()}
                  </span>
                </Show>
              </span>
              {section.title}
            </button>
          );
        }}</For>
      </div>
    </nav>
  );
};

export default SectionMenu;
