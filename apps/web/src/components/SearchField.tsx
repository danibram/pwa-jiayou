import { Show, type Component } from 'solid-js';
import Icon from './Icon';

/** The search box of Buscar, of a topic and of the Temas index. */
const SearchField: Component<{
  label: string;
  placeholder: string;
  value: string;
  onInput: (value: string) => void;
  autofocus?: boolean;
  class?: string;
}> = (props) => {
  let input!: HTMLInputElement;
  return (
    <label class={`block ${props.class ?? ''}`}>
      <span class="sr-only">{props.label}</span>
      <span class="relative flex items-center">
        <Icon name="search" size={18} class="pointer-events-none absolute left-3 text-ink-faint" />
        <input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck={false} value={props.value}
          onInput={(e) => { if (!e.isComposing) props.onInput(e.currentTarget.value); }}
          onCompositionEnd={(e) => props.onInput(e.currentTarget.value)}
          ref={(el) => {
            input = el;
            if (props.autofocus) queueMicrotask(() => el.focus());
          }}
          placeholder={props.placeholder} class="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-11 text-base text-ink shadow-lift placeholder:text-ink-faint" />
        <Show when={props.value}>
          <button
            type="button"
            class="absolute right-0 flex h-11 w-11 items-center justify-center rounded-full text-ink-faint hover:text-ink"
            aria-label="Borrar búsqueda"
            onClick={() => { props.onInput(''); input.focus(); }}
          >
            <Icon name="close" size={16} />
          </button>
        </Show>
      </span>
    </label>
  );
};

export default SearchField;
