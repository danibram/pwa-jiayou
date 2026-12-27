import { For, type Component } from 'solid-js';
import type { Section } from '../screen';
import Icon, { type IconName } from './Icon';

const SECTIONS: { id: Section; title: string; icon: IconName }[] = [
  { id: 'hoy', title: 'Hoy', icon: 'landscape' },
  { id: 'temas', title: 'Temas', icon: 'sprout' },
  { id: 'caracteres', title: 'Caracteres', icon: 'hanzi' },
  { id: 'buscar', title: 'Buscar', icon: 'search' },
];

const SectionMenu: Component<{ active?: Section; onOpen: (section: Section) => void }> = (props) => {
  return (
    <nav class="section-menu" aria-label="Secciones">
      <div class="grid h-full grid-cols-4 gap-1 rounded-[1.375rem] border border-line/70 bg-surface p-1 shadow-lift">
        <For each={SECTIONS}>{(section) => (
          <button
            type="button"
            class="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.0625rem] text-xs min-[360px]:text-[0.8125rem] leading-tight transition-colors duration-200 ease-out active:scale-[0.97]"
            classList={{
              'bg-line/60 font-semibold text-ink dark:bg-line dark:text-gold-deep': props.active === section.id,
              'font-medium text-ink-soft': props.active !== section.id,
            }}
            aria-current={props.active === section.id ? 'page' : undefined}
            onClick={() => props.onOpen(section.id)}
          >
            <Icon name={section.icon} size={24} />
            {section.title}
          </button>
        )}</For>
      </div>
    </nav>
  );
};

export default SectionMenu;
