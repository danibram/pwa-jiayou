import { Show, type JSX } from 'solid-js';
import Icon from './Icon';

interface Props {
  title: string;
  /** The setting in force, so nobody has to open it to know. */
  value?: string;
  help?: string;
  onOpen: () => void;
}

/** One line of Opciones that opens its own page. */
export function OptionRow(props: Props) {
  return (
    <button type="button" class="flex min-h-[3.75rem] w-full items-center gap-3 border-t border-line/70 px-4 py-2 text-left first:border-t-0 active:bg-ink/5" onClick={() => props.onOpen()}>
      <span class="min-w-0 flex-1">
        <span class="block font-semibold leading-tight">{props.title}</span>
        <Show when={props.help}><span class="mt-0.5 block text-sm leading-snug text-ink-soft">{props.help}</span></Show>
      </span>
      <Show when={props.value}><span class="shrink-0 text-sm text-ink-soft">{props.value}</span></Show>
      <Icon name="next" size={18} class="shrink-0 text-ink-faint" />
    </button>
  );
}

export function OptionGroup(props: { title: string; children: JSX.Element }) {
  return (
    <section class="mt-5 first:mt-2" aria-label={props.title}>
      <h2 class="eyebrow px-1">{props.title}</h2>
      <div class="sheet mt-1.5 overflow-hidden">{props.children}</div>
    </section>
  );
}
