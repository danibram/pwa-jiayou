import { createSignal, Show, type JSX } from 'solid-js';
import Icon from './Icon';
import SearchField from './SearchField';
import SegmentedPicker, { type SegmentedOption } from './SegmentedPicker';

interface Props<T extends string> {
  tabs: { label: string; options: SegmentedOption<T>[]; value: T; onChange: (value: T) => void };
  search: { label: string; placeholder: string; value: string; onInput: (value: string) => void };
  class?: string;
}

/** Tabs with a search button beside them. The button grows into a field that pushes the tabs out of the row. */
function SearchTabs<T extends string>(props: Props<T>): JSX.Element {
  let input!: HTMLInputElement;
  let trigger: HTMLButtonElement | undefined;
  const [asked, setAsked] = createSignal(false);
  const open = () => asked() || !!props.search.value;
  const type = (value: string) => {
    // Deleting the text of a search restored by Back must not close the field under the cursor.
    setAsked(true);
    props.search.onInput(value);
  };
  const close = () => {
    props.search.onInput('');
    setAsked(false);
    trigger?.focus();
  };
  return (
    <div class={`-mx-4 flex items-center justify-end gap-2 overflow-x-clip px-4 ${props.class ?? ''}`}>
      <div class="w-[calc(100%-3.25rem)] shrink-0 transition-[opacity,visibility] duration-200" classList={{ 'invisible opacity-0': open() }}>
        <SegmentedPicker label={props.tabs.label} options={props.tabs.options} value={props.tabs.value} onChange={props.tabs.onChange} />
      </div>
      <div class="relative shrink-0 transition-[width] duration-300 ease-out" classList={{ 'w-full': open(), 'w-11': !open() }}>
        <Show when={open()} fallback={
          <button ref={trigger} type="button" class="btn-quiet h-11 w-11 rounded-full p-0" aria-label={props.search.label}
            // The field takes the focus in the same tap. iPhone only opens the keyboard then.
            onClick={() => { setAsked(true); input.focus({ preventScroll: true }); }}>
            <Icon name="search" size={18} />
          </button>
        }>
          <SearchField {...props.search} onInput={type} ref={(el) => { input = el; }} onClose={close} />
        </Show>
      </div>
    </div>
  );
}

export default SearchTabs;
