import { PublishedMedia } from './PublishedMedia';
import { Component, Show, createMemo, createSignal } from 'solid-js';
import { leadSense } from '@jiayou/content';
import { useEditor } from '../lib/store';
import { EntryList, OUTSIDE_HSK } from './EntryList';
import { CharacterBreakdown, CharacterHistory, CharacterReadings, CharacterSentence } from './CharacterFields';
import { Field, Hanzi, LevelTag, Pinyin } from './text';

const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

const CharactersSection: Component = () => {
  const editor = useEditor();
  const [query, setQuery] = createSignal('');
  const [level, setLevel] = createSignal(0);
  const characters = createMemo(() => {
    const term = fold(query().trim());
    const filter = level();
    return editor.snapshot().characters.filter(c =>
      (!filter || (c.hsk_level ?? OUTSIDE_HSK) === filter) &&
      (!term || fold(`${c.character} ${c.traditional} ${c.pinyin} ${c.gloss ?? ''} ${c.definition}`).includes(term)));
  });
  const changed = createMemo(() => new Set(editor.changesDeferred().filter((change) => change.kind === 'character').map((change) => change.id)));
  const wordsWith = createMemo(() => {
    const char = editor.character();
    if (!char) return [];
    return (editor.snapshot().vocabulary ?? []).filter((w) => w.characters.includes(char.character));
  });

  return (
    <div class="workspace">
      <EntryList
        label="Caracteres"
        items={characters()}
        key={(c) => c.character}
        selected={editor.selected()}
        onSelect={editor.setSelected}
        query={query()}
        onQuery={setQuery}
        placeholder="Carácter, pinyin o significado"
        levels outsideHsk
        level={level()}
        onLevel={setLevel}
        row={(c) => (
          <>
            <Hanzi text={c.character} size="md" class="row-glyph" />
            <span class="row-text">
              <span class="row-title"><Pinyin text={c.pinyin} /></span>
              <span class="row-sub">{c.gloss || c.definition}</span>
            </span>
            <span class="row-meta"><Show when={changed().has(c.character)}><span class="dot dot-changed" title="Modificado" /></Show><LevelTag character level={c.hsk_level} /></span>
          </>
        )}
      />
      <section class="detail" aria-label="Ficha del carácter">
        <Show when={editor.character()} fallback={<div class="placeholder"><Hanzi text="字" size="xl" /><p>Elige un carácter para editar su ficha.</p></div>}>
          {(c) => (
            <>
              <header class="detail-head">
                <div>
                  <p class="eyebrow"><LevelTag character level={c().hsk_level} /> <span>Radical {c().radical} · {c().stroke_count} trazos</span></p>
                  <h2><Hanzi text={c().character} size="lg" /> <Pinyin text={c().pinyin} class="detail-pinyin" /><Show when={c().traditional !== c().character}><span class="muted"> · trad. <Hanzi text={c().traditional} size="sm" /></span></Show></h2>
                </div>
              </header>
              <CharacterReadings row={c()} />
              <Field label="Significado breve" value={c().gloss ?? ''} placeholder="Significado principal" onInput={(value) => editor.updateCharacter('gloss', value)} hint="Lo que ve el alumno en la ficha. Si queda vacío, la app usa la primera acepción de la definición." />
              <Field label="Definición" value={c().definition} multiline onInput={(value) => editor.updateCharacter('definition', value)} />
              <fieldset class="example-field">
                <legend>Ejemplo</legend>
                <div class="grid-3">
                  <Field label="Palabra" value={c().example?.word ?? ''} mono lang="zh-Hans" onInput={(value) => editor.updateExample('word', value)} />
                  <Field label="Pinyin del ejemplo" value={c().example?.pinyin ?? ''} onInput={(value) => editor.updateExample('pinyin', value)} />
                  <Field label="Traducción del ejemplo" value={c().example?.es ?? ''} onInput={(value) => editor.updateExample('es', value)} />
                </div>
                <p class="hint">Los tres campos van juntos. Un ejemplo a medias no se publica.</p>
              </fieldset>
              <PublishedMedia id={c().character} />
              <CharacterSentence row={c()} />
              <CharacterBreakdown row={c()} />
              <CharacterHistory row={c()} />
              <Show when={wordsWith().length}>
                <section class="related">
                  <h3>Palabras con {c().character}</h3>
                  <ul>{wordsWith().map((w) => (
                    <li>
                      <button type="button" class="relation-hit" aria-label={`Abrir palabra ${w.simplified} · ${w.pinyin}`} onClick={() => editor.openEntry('words', w.id)}>
                        <Hanzi text={w.simplified} size="sm" />
                        <span class="row-text">
                          <Pinyin text={w.pinyin} />
                          <span class="row-sub">{leadSense(w.senses)}</span>
                        </span>
                      </button>
                    </li>
                  ))}</ul>
                </section>
              </Show>
            </>
          )}
        </Show>
      </section>
    </div>
  );
};

export default CharactersSection;
