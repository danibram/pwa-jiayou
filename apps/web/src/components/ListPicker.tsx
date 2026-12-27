import { createSignal, For, Show } from 'solid-js';
import { FAVORITES, personalLists, type PersonalList } from '../stores/personalLists';
import type { VocabularyEntry } from '../data/vocabulary';
import { saveStudyMedia } from '../utils/levelPacks';
import Drawer from './Drawer';
import Icon from './Icon';

export default function ListPicker(props: { word: VocabularyEntry; close: () => void }) {
  const word = props.word;
  const [picked, setPicked] = createSignal(new Set(personalLists.lists().filter(l => l.wordIds.includes(word.id)).map(l => l.id)));
  const [created, setCreated] = createSignal<PersonalList[]>([]);
  const [name, setName] = createSignal('');
  const [editing, setEditing] = createSignal(false);
  const [error, setError] = createSignal('');
  const choose = (id: string, checked: boolean) => {
    const next = new Set(picked());
    if (checked) next.add(id);
    else next.delete(id);
    setPicked(next);
  };
  const create = () => {
    const title = name().trim();
    if (!title) return false;
    if ([...personalLists.lists(), ...created()].some(l => l.title.toLowerCase() === title.toLowerCase())) {
      setError('Ya tienes una lista con ese nombre.');
      return false;
    }
    const id = 'my-' + (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36));
    setCreated(rows => [...rows, { id, title, wordIds: [] }]);
    choose(id, true);
    setEditing(false);
    setName('');
    setError('');
    return true;
  };
  const confirm = () => {
    if (editing() && name().trim() && !create()) return;
    const wasFavorite = personalLists.favorites().includes(word.id);
    try {
      personalLists.save(word.id, picked(), created().filter(l => picked().has(l.id)));
    } catch {
      setError('No se pudieron guardar tus listas en este navegador. Vuelve a intentarlo.');
      return;
    }
    if (!wasFavorite && picked().has(FAVORITES)) void saveStudyMedia();
    props.close();
  };
  return (
    <Drawer onClose={props.close} aria-labelledby="save-word-title">
      <div class="px-5 pb-6 pt-5">
        <h2 id="save-word-title" class="font-display text-xl font-semibold">Guardar <span class="font-hanzi" lang="zh-CN">{word.simplified}</span></h2>
        <p class="mb-3 text-sm text-ink-soft">{word.pinyin} · {word.senses[0].text}</p>
        <For each={[...personalLists.lists(), ...created()]}>{list =>
          <label class="flex min-h-14 items-center gap-3 border-t border-line py-2">
            <input type="checkbox" class="h-5 w-5 shrink-0 accent-jade" checked={picked().has(list.id)}
              onChange={event => choose(list.id, event.currentTarget.checked)} />
            <span class="min-w-0 flex-1 break-words">{list.title}</span>
            <Show when={list.id === FAVORITES}><span class="text-sm text-ink-soft">Se incluye en Hoy</span></Show>
          </label>
        }</For>
        <Show when={editing()} fallback={
          <button type="button" class="btn-ghost min-h-12 gap-2" onClick={() => setEditing(true)}><Icon name="plus" size={18} /> Crear lista</button>
        }>
          <form class="flex gap-2 py-2" onSubmit={event => { event.preventDefault(); create(); }}>
            <input ref={el => queueMicrotask(() => el.focus())} class="min-w-0 flex-1 rounded-tile border border-line bg-paper px-3"
              aria-label="Nombre de la lista" placeholder="Nombre de la lista" maxlength={80} value={name()}
              onInput={e => { setName(e.currentTarget.value); setError(''); }} />
            <button type="submit" class="btn-quiet h-11 px-4" disabled={!name().trim()}>Crear</button>
          </form>
        </Show>
        <Show when={error()}><p role="alert" class="text-sm text-seal">{error()}</p></Show>
        <button type="button" class="btn-ink mt-4 h-12 w-full" onClick={confirm}>Listo</button>
      </div>
    </Drawer>
  );
}
