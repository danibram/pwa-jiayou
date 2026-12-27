import { SentencePicker, SharedSentence } from './SentenceLinks';
import { For, Index, Show } from 'solid-js';
import type { CharacterEvolution, DictionaryCharacter } from '@jiayou/content';
import { useEditor } from '../lib/store';
import { Field } from './text';

type Props = { row: DictionaryCharacter };
const indices = [
  ['stroke_count', 'Número de trazos'],
  ['general_standard', 'Índice estándar'],
  ['frequency_rank', 'Rango de frecuencia'],
] as const;

export function CharacterReadings(props: Props) {
  const { updateCharacter, editCharacter } = useEditor();
  return <>
    <div class="grid-3">
      <Field label="Pinyin del carácter" value={props.row.pinyin} onInput={v => updateCharacter('pinyin', v)} />
      <Field label="Tradicional" mono value={props.row.traditional} onInput={v => updateCharacter('traditional', v)} />
      <Field label="Radical" mono value={props.row.radical} onInput={v => updateCharacter('radical', v)} />
    </div>
    <div class="grid-3">
      <For each={indices}>{([field, label]) => (
        <label class="field"><span class="label">{label}</span>
          <input type="number" min="0" step="1" value={props.row[field] ?? ''}
            onInput={event => {
              const n = event.currentTarget.valueAsNumber;
              if (Number.isNaN(n)) editCharacter(row => { row[field] = 0; });
              else if (Number.isSafeInteger(n) && n >= 0) editCharacter(row => { row[field] = n; });
              else event.currentTarget.value = String(props.row[field] ?? '');
            }} />
        </label>
      )}</For>
    </div>
  </>;
}

export function CharacterSentence(props: Props) {
  const editor = useEditor();
  const set = editor.updateCharacterSentence;
  return <fieldset class="example-field">
    <legend>Frase del carácter</legend>
    <Show when={props.row.sentence}>{value => <SharedSentence sentence={value()} />}</Show>
    <Field label="Frase en chino" value={props.row.sentence?.chinese ?? ''} mono lang="zh-Hans" onInput={v => set('chinese', v)} />
    <div class="grid-2">
      <Field label="Pinyin de la frase" value={props.row.sentence?.pinyin ?? ''} onInput={v => set('pinyin', v)} />
      <Field label="Traducción de la frase" value={props.row.sentence?.spanish ?? ''} onInput={v => set('spanish', v)} />
    </div>
    <Show when={props.row.sentence} fallback={<SentencePicker target={props.row.character} character />}>
      <button type="button" class="btn btn-ghost" onClick={() => editor.editCharacter(row => { delete row.sentence; })}>
        Quitar frase de esta ficha
      </button>
    </Show>
  </fieldset>;
}

export function CharacterBreakdown(props: Props) {
  const { editCharacter } = useEditor();
  const setPair = (key: keyof NonNullable<DictionaryCharacter['parts']>, value: string) =>
    editCharacter(row => { row.parts![key] = value; });
  return <fieldset class="example-field">
    <legend>Componentes</legend>
    <Show when={props.row.parts}>{p => <>
      <div class="grid-2">
        <Field label="Componente semántico" mono value={p().semantic} onInput={v => setPair('semantic', v)} />
        <Field label="Pista de significado" value={p().hint} onInput={v => setPair('hint', v)} />
        <Field label="Componente fonético" mono value={p().phonetic} onInput={v => setPair('phonetic', v)} />
        <Field label="Lectura del componente" value={p().reading} onInput={v => setPair('reading', v)} />
      </div>
      <Field label="Distribución de trazos" value={p().strokes} onInput={v => setPair('strokes', v)}
        hint="Escribe una letra por trazo, en orden. Usa s para el significado y p para el sonido." />
    </>}</Show>
    <Show when={props.row.shape}>{s => <>
      <Field label="Piezas en orden" value={s().chars} mono hint="Escribe los componentes seguidos, sin espacios."
        onInput={chars => editCharacter(row => {
          const shape = row.shape!;
          shape.chars = chars;
          shape.hints = Array.from(chars, (_, i) => shape.hints[i] ?? '');
          shape.roles = Array.from(chars, (_, i) => shape.roles[i] ?? 'v').join('');
        })} />
      <Index each={Array.from(s().chars)}>{(piece, i) => <div class="grid-2">
        <Field label={`Pista de ${i} · ${piece()}`} value={s().hints[i] ?? ''} onInput={v => editCharacter(row => { row.shape!.hints[i] = v; })} />
        <label class="field"><span class="label">Función de {i} · {piece()}</span>
          <select value={s().roles[i]} onChange={event => {
            const role = event.currentTarget.value;
            editCharacter(row => {
              const shape = row.shape!;
              shape.roles = shape.roles.slice(0, i) + role + shape.roles.slice(i + 1);
            });
          }}>
            <option value="v">Forma</option>
            <option value="s">Significado</option>
            <option value="p">Sonido</option>
            <option value="a">Sonido abreviado</option>
          </select>
        </label>
      </div>}</Index>
      <Field label="Distribución de trazos" value={s().strokes} onInput={v => editCharacter(row => { row.shape!.strokes = v; })}
        hint="Escribe el número de la pieza a la que pertenece cada trazo, en orden. La primera pieza es 0." />
    </>}</Show>
    <Show when={!props.row.parts && !props.row.shape} fallback={
      <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => { delete row.parts; delete row.shape; })}>Quitar desglose</button>
    }>
      <div class="sublist-actions">
        <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => {
          row.parts = { semantic: '', hint: '', phonetic: '', reading: '', strokes: '' };
        })}>Añadir significado y sonido</button>
        <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => {
          row.shape = { chars: '', roles: '', hints: [], strokes: '' };
        })}>Añadir desglose por piezas</button>
      </div>
    </Show>
  </fieldset>;
}

export function CharacterHistory(props: Props) {
  const { editCharacter, availableDrawings } = useEditor();
  const evolve = (update: (e: CharacterEvolution) => void) => editCharacter(row => update(row.origin!.evolution!));
  const dropCredit = (e: CharacterEvolution, id: string) => {
    if (!e.credits) return;
    delete e.credits[id];
    if (!Object.keys(e.credits).length) delete e.credits;
  };
  return <fieldset class="example-field">
    <legend>Historia del carácter</legend>
    <Show when={props.row.origin} fallback={
      <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => {
        row.origin = { type: 'origen', text: '' };
      })}>Añadir nota histórica</button>
    }>{note => <>
      <label class="field"><span class="label">Tipo de nota</span>
        <select value={note().type} onChange={event => {
          const type = event.currentTarget.value;
          editCharacter(row => { row.origin!.type = type === 'forma' ? 'forma' : 'origen'; });
        }}>
          <option value="origen">Origen</option>
          <option value="forma">Forma</option>
        </select>
      </label>
      <Field label="Nota histórica" value={note().text} multiline
        hint={`Incluye ${props.row.character} en la explicación. ${[...note().text].length} de 175 caracteres.`}
        onInput={text => editCharacter(row => { row.origin!.text = text; })} />
      <Show when={note().evolution} fallback={
        <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => {
          row.origin!.evolution = { reference: props.row.character, images: [], descriptions: [] };
        })}>Añadir evolución</button>
      }>{form => <>
        <div class="grid-2">
          <Field label="Carácter de referencia" mono value={form().reference} onInput={v => evolve(e => { e.reference = v; })} />
          <Field label="Forma tradicional en la nota" mono value={form().traditional ?? ''} hint="Si la indicas, inclúyela en la nota."
            onInput={v => evolve(e => { if (v) e.traditional = v; else delete e.traditional; })} />
        </div>
        <Field label="Fuente adicional" value={form().extra ?? ''} placeholder="https://" onInput={v => evolve(e => { if (v) e.extra = v; else delete e.extra; })} />
        <datalist id="history-drawings"><For each={availableDrawings()}>{id => <option value={id} />}</For></datalist>
        <Index each={form().images}>{(id, i) => <div class="word-sense">
          <label class="field"><span class="label">Grafía {i + 1}</span>
            <input list="history-drawings" value={id()} placeholder="Busca un carácter" onInput={event => {
              const next = event.currentTarget.value;
              if (next === id()) return;
              evolve(e => {
                dropCredit(e, e.images[i]);
                e.images[i] = next;
              });
            }} />
          </label>
          <Field label={`Descripción de la grafía ${i + 1}`} value={form().descriptions[i]} onInput={v => evolve(e => { e.descriptions[i] = v; })} />
          <Field label={`Fuente de la grafía ${i + 1}`} value={form().credits?.[id()] ?? ''} placeholder="https://"
            disabled={!availableDrawings().includes(id())}
            onInput={v => evolve(e => { if (v) e.credits = { ...e.credits, [id()]: v }; else dropCredit(e, id()); })} />
          <button type="button" class="btn btn-quiet" onClick={() => evolve(e => {
            dropCredit(e, e.images[i]);
            e.images.splice(i, 1);
            e.descriptions.splice(i, 1);
          })}>Quitar grafía {i + 1}</button>
        </div>}</Index>
        <Show when={form().images.length + Number(!!form().traditional) < 2}>
          <button type="button" class="btn btn-quiet" onClick={() => evolve(e => {
            e.images.push('');
            e.descriptions.push('');
          })}>Añadir grafía</button>
        </Show>
        <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => { delete row.origin!.evolution; })}>Quitar evolución</button>
      </>}</Show>
      <button type="button" class="btn btn-quiet" onClick={() => editCharacter(row => { delete row.origin; })}>Quitar nota histórica</button>
    </>}</Show>
  </fieldset>;
}
