import { createMemo, createResource, createSignal, Show } from 'solid-js';
import CharacterGrid from '../components/CharacterGrid';
import { useLearningStore } from '../components/LearningStoreContext';
import SegmentedPicker from '../components/SegmentedPicker';
import { characterStore } from '../stores/characterStore';
import { STUDY_RULES } from '@jiayou/learning/types';
import { writingState } from '../utils/characterProgress';

interface Props {
  /** Opens on the ones the learner gets wrong. */
  weak?: boolean;
  /** Starts a session with what is due and new, or with the ones the learner gets wrong. */
  onWrite: (weak: boolean) => void;
  onWriteOne: (char: string) => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The front page of Trazos: the characters of the plan, how each one goes, and what a session would bring. */
export default function Caracteres(props: Props) {
  const store = useLearningStore();
  const [show, setShow] = createSignal<'todos' | 'cuestan'>(props.weak ? 'cuestan' : 'todos');
  const groups = createMemo(() => {
    const rows = characterStore.getCharactersByLevel();
    return [...new Set(rows.map(row => row.hsk_level))].sort().map(level => ({
      title: `HSK ${level}`,
      characters: rows.filter(row => row.hsk_level === level).map(row => row.character),
    }));
  });
  const weak = createMemo(() => groups().flatMap(group => group.characters).filter(char => writingState(char, store) === 'weak'));
  const shown = createMemo(() => (show() === 'todos' ? groups() : [{ characters: weak() }]));
  const [paused] = createResource(() => store.activeSessions().then(sessions => sessions.some(s => s.mode === 'strokes' && s.scope.kind === 'all')).catch(() => false));
  const counts = createMemo(() => store.previewPlan('strokes')?.counts);
  const detail = () => {
    if (paused()) return 'Sigue donde lo dejaste';
    const due = counts()?.scheduled ?? 0;
    const fresh = counts()?.newItems ?? 0;
    return [due ? plural(due, 'repaso', 'repasos') : '', fresh ? plural(fresh, 'nuevo', 'nuevos') : ''].filter(Boolean).join(' y ');
  };

  return (
    <div class="screen">
      <h1 class="mt-1 font-display text-[1.75rem] font-semibold leading-tight [@media(max-height:480px)]:sr-only">Tus caracteres</h1>
      <SegmentedPicker class="mt-3 [@media(max-height:480px)]:mt-0" label="Qué caracteres ver" value={show()} onChange={setShow}
        options={[{ value: 'todos', label: 'Todos' }, { value: 'cuestan', label: weak().length ? `Te cuestan, ${weak().length}` : 'Te cuestan' }]} />
      <CharacterGrid groups={shown()} onWrite={props.onWriteOne} empty={
        <p class="mt-8 text-center text-sm leading-relaxed text-ink-soft">
          {groups().length
            ? 'Ninguno por ahora. Aquí verás los que falles al escribirlos de memoria.'
            : 'Elige un nivel en Opciones y aquí verás sus caracteres.'}
        </p>
      } />
      <Show when={show() === 'cuestan' && weak().length}>
        <button type="button" class="btn-ink mt-2 h-16 shrink-0 flex-col gap-0.5 [@media(max-height:480px)]:h-12" onClick={() => props.onWrite(true)}>
          <span class="leading-tight">Escribir</span>
          <span class="font-sans text-xs leading-tight tabular-nums opacity-85">{weak().length === 1 ? 'El que te cuesta' : `${Math.min(weak().length, STUDY_RULES.writingRound)} que te cuestan`}</span>
        </button>
      </Show>
      <Show when={show() === 'todos' && groups().length}>
        <Show when={detail()} fallback={<p role="status" class="mt-2 shrink-0 text-center text-sm text-ink-soft">Todo al día. Si quieres seguir, toca un carácter y escríbelo.</p>}>
          <button type="button" class="btn-ink mt-2 h-16 shrink-0 flex-col gap-0.5 [@media(max-height:480px)]:h-12" onClick={() => props.onWrite(false)}>
            <span class="leading-tight">Escribir</span>
            <span class="font-sans text-xs leading-tight tabular-nums opacity-85">{detail()}</span>
          </button>
        </Show>
      </Show>
    </div>
  );
}
