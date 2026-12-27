import { For, Show, createMemo, createSignal } from 'solid-js';
import type { VocabularyExample } from '@jiayou/content';
import { sentenceUses, type SentenceUse } from '../lib/links';
import { examplesFor, useEditor } from '../lib/store';

export function SharedSentence(props: { sentence: VocabularyExample }) {
  const editor = useEditor();
  const others = createMemo(() => editor.otherOwners(props.sentence.sentenceId));
  return <Show when={others().length}>
    <p class="hint">Al editar la frase, también cambia en estas fichas. Si la quitas, solo desaparece de aquí.</p>
    <div class="chips">
      <For each={others()}>{use => (
        <button type="button" class="chip" onClick={() => editor.openEntry(use.section, use.id)}>
          {use.section === 'words' ? 'Palabra' : 'Carácter'} <span lang="zh-Hans">{use.title}</span>
        </button>
      )}</For>
    </div>
  </Show>;
}

export function SentencePicker(props: { target: string; character?: boolean }) {
  const editor = useEditor();
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const matches = createMemo(() => {
    const results: SentenceUse[] = [];
    if (!open() || !props.target) return results;
    const search = query().trim().toLowerCase();
    const word = !props.character && editor.word();
    const attached = new Set(word ? examplesFor(word).map(s => s.chinese) : []);
    const seen = new Set<string>();
    for (const use of sentenceUses(editor.snapshot())) {
      const { chinese, pinyin, spanish, sentenceId } = use.sentence;
      if (!chinese.includes(props.target) || !spanish || (props.character && !pinyin) || attached.has(chinese)) continue;
      if (search && ![chinese, spanish, pinyin, use.title].some(text => text?.toLowerCase().includes(search))) continue;
      if (sentenceId && seen.has(sentenceId)) continue;
      if (sentenceId) seen.add(sentenceId);
      results.push(use);
      if (results.length === 8) break;
    }
    return results;
  });
  const close = () => { setOpen(false); setQuery(''); };
  return <Show when={props.target}>
    <button type="button" class="btn btn-ghost" aria-expanded={open()} onClick={() => open() ? close() : setOpen(true)}>
      {open() ? 'Cerrar búsqueda' : 'Usar una frase existente'}
    </button>
    <Show when={open()}>
      <div class="field">
        <label for="sentence-search">Buscar una frase con {props.target}</label>
        <input id="sentence-search" type="search" value={query()} onInput={e => setQuery(e.currentTarget.value)} />
      </div>
      <ul class="relation-hits">
        <For each={matches()} fallback={<li class="hint">No hay otras frases con {props.target} que puedas añadir.</li>}>{use => (
          <li>
            <button type="button" class="relation-hit" onClick={() => { editor.linkSentence(use); close(); }}>
              <span class="tag">{use.title}</span>
              <span class="row-text">
                <span class="row-title" lang="zh-Hans">{use.sentence.chinese}</span>
                <span class="row-sub">{use.sentence.pinyin} · {use.sentence.spanish}</span>
              </span>
              <span>Compartir</span>
            </button>
          </li>
        )}</For>
      </ul>
    </Show>
  </Show>;
}
