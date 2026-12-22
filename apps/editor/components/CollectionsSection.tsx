import { For, Show, createMemo, createSignal } from 'solid-js';
import { leadSense, sensesText, topicMembers, type Topic } from '@jiayou/content';
import { useEditor } from '../lib/store';
import { Field, Hanzi, Pinyin } from './text';

const toggle = <T,>(set: Set<T>, key: T) => {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
};

const wordCount = (n: number) => n === 1 ? '1 palabra' : n + ' palabras';

export default function CollectionsSection() {
  const editor = useEditor();
  const lists = createMemo(() => editor.snapshot().topics.filter(t => t.kind === 'collection'));
  /** Lists in tree order, so each one follows the list that holds it. */
  const tree = createMemo(() => {
    const rows: { list: Topic; depth: number }[] = [];
    const add = (parentId: string | undefined, depth: number) => {
      for (const list of lists()) if (list.parentId === parentId) {
        rows.push({ list, depth });
        add(list.id, depth + 1);
      }
    };
    add(undefined, 0);
    return rows;
  });
  /** A list cannot go inside itself or inside a list it holds. */
  const parents = (id: string) => {
    const own = topicMembers(lists(), id);
    return lists().filter(list => !own.has(list.id));
  };
  const topics = createMemo(() => editor.snapshot().topics.filter(t => t.kind !== 'collection'));
  const [levels, setLevels] = createSignal(new Set<number>());
  const [filters, setFilters] = createSignal(new Set<string>());
  const [query, setQuery] = createSignal('');
  const [only, setOnly] = createSignal(false);
  const [limit, setLimit] = createSignal(60);
  const clear = () => {
    setLevels(new Set<number>());
    setFilters(new Set<string>());
    setQuery('');
    setOnly(false);
    setLimit(60);
  };
  const children = createMemo(() => lists().filter(list => list.parentId === editor.selected()));
  const available = createMemo(() => lists().filter(list => !list.parentId && !topicMembers(lists(), list.id).has(editor.selected())));
  const openList = (id: string) => {
    clear();
    editor.setSelected(id);
  };
  const assigned = createMemo(() => new Set(editor.topic()?.wordIds));
  const results = createMemo(() => {
    const ids = new Set([...filters()].flatMap(id => [...topicMembers(topics(), id)]));
    const q = query().trim().toLowerCase();
    return editor.snapshot().vocabulary.filter(w =>
      !w.retired && (!only() || assigned().has(w.id)) &&
      (!levels().size || levels().has(w.level ?? 0)) &&
      (!ids.size || w.topicIds.some(id => ids.has(id))) &&
      (!q || [w.simplified, w.traditional, w.pinyin, sensesText(w.senses)].join(' ').toLowerCase().includes(q)));
  });
  const apply = (add: boolean) => editor.setMembership(results().map(w => w.id), add);
  return (
    <div class="workspace">
      <section class="list-col" aria-label="Listas públicas">
        <div class="list-tools">
          <p class="count">{lists().length === 1 ? '1 lista pública' : lists().length + ' listas públicas'}</p>
          <button class="btn btn-quiet" onClick={() => { clear(); editor.addCollection(); }}>Nueva lista</button>
        </div>
        <div class="list">
          <For each={tree()}>{({ list, depth }) => (
            <button class="row" style={{ 'padding-left': depth ? `${depth * 1.25 + 0.75}rem` : undefined }} aria-pressed={editor.selected() === list.id} onClick={() => openList(list.id)}>
              <Hanzi text={list.glyph} size="md" class="row-glyph" />
              <span class="row-text"><span class="row-title">{list.title || 'Nueva lista'}</span>
                <span class="row-sub">{wordCount(list.wordIds?.length ?? 0)}{list.listed === false ? ' · Oculta' : ''}</span>
              </span>
            </button>
          )}</For>
        </div>
      </section>
      <section class="detail" aria-label="Editar lista pública">
        <Show when={editor.topic()} fallback={<div class="placeholder"><Hanzi text="集" size="xl" /><p>Crea una lista para todos con palabras de varios temas y niveles.</p></div>}>
          {list => <>
            <header class="detail-head">
              <h2>{list().title || 'Nueva lista'}</h2>
              <Show when={editor.isNewTopic(list().id)}><button class="btn btn-ghost" onClick={() => editor.removeTopic(list().id)}>Quitar lista</button></Show>
            </header>
            <Field label="Nombre de la lista" value={list().title} placeholder="Mi primer viaje a China" onInput={v => editor.updateTopic('title', v)} />
            <label class="field">
              <span class="label">Dentro de</span>
              <select aria-label="Lista que la contiene" value={list().parentId ?? ''} onChange={e => editor.setListParent(list().id, e.currentTarget.value)}>
                <option value="">Ninguna lista</option>
                <For each={parents(list().id)}>{parent => <option value={parent.id} selected={parent.id === list().parentId}>{parent.title || parent.id}</option>}</For>
              </select>
            </label>
            <label class="check"><input type="checkbox" checked={list().listed !== false} onChange={e => editor.updateTopic('listed', e.currentTarget.checked)} /> Visible en el explorador</label>
            <fieldset class="sublists">
              <legend>Sublistas · {children().length}</legend>
              <Show when={children().length}>
                <ul>
                  <For each={children()}>{(child, index) => (
                    <li>
                      <button class="sublist-title" onClick={() => openList(child.id)}>
                        {child.title || 'Nueva lista'}
                        <span class="row-sub">{wordCount(child.wordIds?.length ?? 0)}{child.listed === false ? ' · Oculta' : ''}</span>
                      </button>
                      <button class="btn btn-ghost" aria-label={`Subir ${child.title}`} disabled={index() === 0} onClick={() => editor.moveSublist(child.id, -1)}>↑</button>
                      <button class="btn btn-ghost" aria-label={`Bajar ${child.title}`} disabled={index() === children().length - 1} onClick={() => editor.moveSublist(child.id, 1)}>↓</button>
                      <button class="btn btn-ghost" aria-label={`Separar ${child.title}`} onClick={() => editor.setListParent(child.id)}>Separar</button>
                    </li>
                  )}</For>
                </ul>
                <p class="hint">La app muestra las sublistas en este orden. Si separas una, pasa a ser una lista independiente y conserva sus palabras.</p>
              </Show>
              <div class="sublist-actions">
                <button class="btn btn-quiet" onClick={() => { clear(); editor.addCollection(list().id); }}>Nueva sublista</button>
                <Show when={available().length}>
                  <select aria-label="Añadir lista existente" onChange={event => {
                    const id = event.currentTarget.value;
                    event.currentTarget.value = '';
                    if (id) editor.setListParent(id, list().id);
                  }}>
                    <option value="">Añadir lista existente</option>
                    <For each={available()}>{item => <option value={item.id}>{item.title || item.id}</option>}</For>
                  </select>
                </Show>
              </div>
            </fieldset>
            <fieldset class="words-field collection">
              <legend>Selección · {wordCount(assigned().size)}</legend>
              <p class="hint">Combina temas y niveles. Solo se publicarán las palabras que marques.</p>
              <div class="flex flex-wrap gap-2 my-3" role="group" aria-label="Niveles">
                <For each={[1, 2, 3, 4, 5, 6, 0]}>{n =>
                  <label class="check"><input type="checkbox" checked={levels().has(n)} onChange={() => setLevels(old => toggle(old, n))} />{n ? 'HSK ' + n : 'Extra'}</label>
                }</For>
              </div>
              <details>
                <summary>Temas y subtemas · {filters().size || 'Todos'}</summary>
                <div class="grid-2 collection-topics">
                  <For each={topics()}>{t =>
                    <label class="check"><input type="checkbox" checked={filters().has(t.id)} onChange={() => setFilters(old => toggle(old, t.id))} />{t.parentId ? '↳ ' : ''}{t.title}</label>
                  }</For>
                </div>
              </details>
              <div class="list-tools">
                <div class="search"><input type="search" aria-label="Buscar palabras para la lista" placeholder="Chino, pinyin o significado" value={query()} onInput={e => setQuery(e.currentTarget.value)} /></div>
                <label class="check"><input type="checkbox" checked={only()} onChange={e => setOnly(e.currentTarget.checked)} /> Solo asignadas</label>
                <button class="btn btn-ghost" onClick={clear}>Limpiar filtros</button>
              </div>
              <div class="bulk">
                <span class="count">{results().length === 1 ? '1 resultado' : results().length + ' resultados'}</span>
                <button class="btn btn-quiet" disabled={!results().length || only()} onClick={() => apply(true)}>Añadir resultados</button>
                <button class="btn btn-quiet" disabled={!results().length || !assigned().size} onClick={() => apply(false)}>Quitar resultados</button>
              </div>
              <div class="list words">
                <For each={results().slice(0, limit())}>{w =>
                  <label class="row check-row">
                    <input type="checkbox" checked={assigned().has(w.id)} onChange={e => editor.setMembership([w.id], e.currentTarget.checked)} />
                    <Hanzi text={w.simplified} size="sm" class="row-glyph" />
                    <span class="row-text"><span class="row-title"><Pinyin text={w.pinyin} /></span><span class="row-sub">{leadSense(w.senses)}</span></span>
                    <span class="row-meta">{w.level ? 'HSK ' + w.level : 'Extra'}</span>
                  </label>
                }</For>
                <Show when={results().length > limit()}><button class="btn btn-quiet more" onClick={() => setLimit(n => n + 60)}>Mostrar más</button></Show>
              </div>
            </fieldset>
          </>}
        </Show>
      </section>
    </div>
  );
}
