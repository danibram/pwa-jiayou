import { type Accessor, type Component, createEffect, createMemo, createSignal, on, Show } from 'solid-js';
import { storage } from '../persistence/keyValue';
import { KEYS } from '../persistence/keys';
import Icon from './Icon';

const readTraditional = () => {
  try {
    return storage.read(KEYS.hanziScript) === 'traditional';
  } catch {
    return false;
  }
};

const [preferTraditional, setTraditional] = createSignal(readTraditional());
export { preferTraditional };

const toggleScript = () => {
  const traditional = setTraditional((value) => !value);
  try {
    storage.write(KEYS.hanziScript, traditional ? 'traditional' : 'simplified');
  } catch {
    // The preference still applies until the page reloads.
  }
};

const animateSwap = (element: Element, from: string) => {
  createEffect(on(preferTraditional, () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    element.animate?.([
      { opacity: 0.2, transform: from },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ], { duration: 300, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1.15)' });
  }, { defer: true }));
};

export const createHanziForms = (simplified: Accessor<string>, traditional: Accessor<string | undefined>) => {
  const variant = createMemo(() => traditional() || simplified());
  const distinct = () => variant() !== simplified();
  const swapped = () => preferTraditional() && distinct();
  const text = () => swapped() ? variant() : simplified();
  const chars = createMemo(() => Array.from(text()));
  return {
    distinct, swapped, text,
    lang: () => swapped() ? 'zh-TW' : 'zh-CN',
    at: (index: number) => chars()[index],
    alternate: () => swapped() ? simplified() : variant(),
    animate: (element: Element) => animateSwap(element, 'translateY(8%) scale(0.78)'),
  };
};

export type HanziForms = ReturnType<typeof createHanziForms>;

const ScriptSwitch: Component<{ forms: HanziForms; class?: string }> = (props) => {
  const label = () => props.forms.swapped() ? 'Simplificado' : 'Tradicional';
  return (
    <Show when={props.forms.distinct()}>
      <button
        type="button"
        class={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs text-ink-soft transition-colors hover:bg-jade-soft/60 active:bg-jade-soft ${props.class ?? ''}`}
        aria-label={`Mostrar ${props.forms.alternate()} en grande, chino ${label().toLowerCase()}`}
        onClick={toggleScript}
      >
        <Icon name="flip" size={15} class="text-jade" />
        {label()}
        <span
          ref={(element) => animateSwap(element, 'translateY(-15%) scale(1.2)')}
          class="font-hanzi text-xl leading-none text-jade"
          lang={props.forms.swapped() ? 'zh-CN' : 'zh-TW'}
        >
          {props.forms.alternate()}
        </span>
      </button>
    </Show>
  );
};

export default ScriptSwitch;
