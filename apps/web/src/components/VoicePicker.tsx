import { For, Show } from 'solid-js';
import Icon from './Icon';
import { currentVoiceMode, setVoiceMode, speak, voices } from '../utils/speech';

/** Choose where the listen button gets its sound. Each choice plays a short sample. */
export default function VoicePicker() {
  let group!: HTMLDivElement;
  const choose = (index: number) => {
    setVoiceMode(voices[index].id);
    speak('nǐ hǎo', '你好', false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (voices.findIndex(voice => voice.id === currentVoiceMode()) + step + voices.length) % voices.length;
    choose(next);
    (group.children[next] as HTMLElement).focus();
  };
  return (
    <>
      <p class="mt-1 px-1 text-sm leading-relaxed text-ink-soft">Quién habla cuando tocas el altavoz. Al elegir una, suena 你好.</p>
      <div ref={group} role="radiogroup" aria-label="Voz del audio" class="sheet mt-3 overflow-hidden" onKeyDown={onKeyDown}>
        <For each={voices}>{(voice, index) => {
          const on = () => currentVoiceMode() === voice.id;
          return (
            <button type="button" role="radio" aria-checked={on()} tabIndex={on() ? 0 : -1}
              class="flex min-h-[3.75rem] w-full items-center gap-3 border-t border-line/70 px-4 py-2 text-left first:border-t-0 active:bg-ink/5" onClick={() => choose(index())}>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold leading-tight">{voice.region}</span>
                <span class="mt-0.5 block text-sm text-ink-soft">{voice.name}</span>
              </span>
              <Show when={on()}><Icon name="check" size={20} class="shrink-0 text-jade" /></Show>
            </button>
          );
        }}</For>
      </div>
    </>
  );
}
