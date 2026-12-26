import { For, Show } from 'solid-js';
import Icon from './Icon';
import SpeakButton from './SpeakButton';
import { currentVoiceMode, rotateVoices, setRotateVoices, setVoiceMode, speak, voices } from '../utils/speech';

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
      <div class="sheet mt-2">
        <label class="flex cursor-pointer items-center gap-3 px-4 py-3">
          <span class="min-w-0 flex-1">
            <span class="block font-semibold leading-tight">Alternar voces</span>
            <span id="rotation-help" class="mt-1 block text-sm leading-snug text-ink-soft">
              Con conexión, cada toque en el altavoz cambia de voz entre las grabaciones disponibles.
            </span>
          </span>
          <input type="checkbox" role="switch" class="switch" aria-label="Alternar voces"
            aria-describedby="rotation-help" checked={rotateVoices()}
            onChange={(event) => setRotateVoices(event.currentTarget.checked)} />
        </label>
        <Show when={rotateVoices()}>
          <div class="flex items-center justify-between gap-3 border-t border-line/70 px-4 py-2">
            <span>Prueba con <span lang="zh-CN" class="font-hanzi text-lg">你好</span></span>
            <SpeakButton pinyin="nǐ hǎo" hanzi="你好" label="Escuchar 你好" />
          </div>
        </Show>
      </div>
      <p class="mt-5 px-1 text-sm leading-relaxed text-ink-soft">
        {rotateVoices() ? 'Elige la voz que sonará sin conexión.' : 'Elige una voz para escuchar 你好.'}
      </p>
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
