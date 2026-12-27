import { createUniqueId, Show, type Component } from 'solid-js';
import Icon from './Icon';

/** A round search box with a button to clear it. */
const SearchField: Component<{
  label: string;
  placeholder: string;
  value: string;
  onInput: (value: string) => void;
  autofocus?: boolean;
  /** With it the cross is always there, and it clears the text and closes the field. Escape does the same. */
  onClose?: () => void;
  ref?: (input: HTMLInputElement) => void;
  class?: string;
}> = (props) => {
  const id = createUniqueId();
  let input!: HTMLInputElement;
  return (
    <div class={`block ${props.class ?? ''}`}>
      <label class="sr-only" for={id}>{props.label}</label>
      <span class="relative flex items-center">
        <Icon name="search" size={18} class="pointer-events-none absolute left-3 text-ink-faint" />
        <input id={id} type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck={false} value={props.value}
          onInput={(e) => { if (!e.isComposing) props.onInput(e.currentTarget.value); }}
          onCompositionEnd={(e) => props.onInput(e.currentTarget.value)}
          onKeyDown={(e) => { if (e.key === 'Escape' && props.onClose) { e.preventDefault(); props.onClose(); } }}
          ref={(el) => {
            input = el;
            props.ref?.(el);
            if (props.autofocus) queueMicrotask(() => el.focus());
          }}
          placeholder={props.placeholder} class="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-11 text-base text-ink shadow-lift placeholder:text-ink-faint" />
        <Show when={props.value || props.onClose}>
          <button
            type="button"
            class="absolute right-0 flex h-11 w-11 items-center justify-center rounded-full text-ink-faint hover:text-ink"
            aria-label={props.onClose ? 'Cerrar búsqueda' : 'Borrar búsqueda'}
            onClick={() => { if (props.onClose) return props.onClose(); props.onInput(''); input.focus(); }}
          >
            <Icon name="close" size={16} />
          </button>
        </Show>
      </span>
    </div>
  );
};

export default SearchField;
