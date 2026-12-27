import { createMemo, createResource, createSignal, For, Show } from 'solid-js';
import CharacterGrid from '../components/CharacterGrid';
import { useLearningStore } from '../components/LearningStoreContext';
import CharacterProgress from '../components/CharacterProgress';
import CharacterDetailSheet from '../components/CharacterDetailSheet';
import { catalogLevels, charactersOfLevel, otherCharacters } from '../data/catalog';
import { HSK_CHARACTERS, OTHER_CHARACTERS, WEAK_CHARACTERS, type CharacterScreen, type StrokeFocus } from '../screen';
import { characterRecord, prepareGlobalSearch } from '../utils/characterSearch';
import { characterItemId } from '@jiayou/learning/items';
import { studyStatusOf } from '@jiayou/learning/progress';
import { characterStore } from '../stores/characterStore';
import { STUDY_RULES } from '@jiayou/learning/types';
import { loadInstalledPacks } from '../utils/levelPacks';
import { characterSkills, writingLevels } from '../utils/characterProgress';

interface Props {
  browse: CharacterScreen;
  onBrowse: (next: CharacterScreen) => void;
  onWrite: (focus: StrokeFocus) => void;
  onWriteOne: (char: string) => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The level filter changes only this view and the group the practice button opens. */
export default function Caracteres(props: Props) {
  const store = useLearningStore();
  const filter = createMemo(() => props.browse.filter ?? 'all');
  const level = createMemo(() => props.browse.level);
  const [characters, { refetch }] = createResource(() => level() ?? 'all', selected =>
    Promise.all([
      typeof selected === 'number' ? loadInstalledPacks([selected])
        : selected !== OTHER_CHARACTERS && loadInstalledPacks(writingLevels(store)),
      (selected === 'all' || selected === OTHER_CHARACTERS) && prepareGlobalSearch(),
    ]).then(() => true, () => false), { initialValue: true });
  const groups = createMemo(() => {
    const current = level();
    const rows = catalogLevels.filter(row => !current || current === HSK_CHARACTERS || row.level === current)
      .map(row => ({ title: 'HSK ' + row.level, characters: charactersOfLevel(row.level) }));
    if (!current || current === OTHER_CHARACTERS) rows.push({ title: 'Fuera de HSK', characters: [...otherCharacters()] });
    return rows;
  });
  const skills = createMemo(() => characterSkills(store, groups().flatMap(group => group.characters)));
  const counts = createMemo(() => {
    const totals = { all: skills().size, ear: 0, memory: 0, mastered: 0, weak: 0 };
    for (const row of skills().values()) {
      if (row.ear) totals.ear++;
      if (row.memory) totals.memory++;
      if (row.mastered) totals.mastered++;
      if (row.weak) totals.weak++;
    }
    return totals;
  });
  const shown = createMemo(() => {
    const key = filter();
    if (key === 'all') return groups();
    return groups().map(group => ({
      ...group, characters: group.characters.filter(char => skills().get(char)?.[key]),
    })).filter(group => group.characters.length);
  });
  const [path, setPath] = createSignal<string[]>([]);
  const record = (char: string) => characterRecord(char, characterStore.state.characters);
  const selected = createMemo(() => {
    const char = path()[path().length - 1];
    return char ? record(char) : undefined;
  });
  const open = (char: string) => {
    if (record(char)) setPath(previous => [...previous, char]);
  };
  const [paused] = createResource(() => store.activeSessions().then(sessions => sessions.some(s => s.mode === 'strokes' && s.scope.kind === 'all')).catch(() => false));
  const plan = createMemo(() => store.previewPlan('strokes')?.counts);
  const sessionFocus = (): StrokeFocus => {
    if (filter() === 'weak') return { kind: 'group', key: WEAK_CHARACTERS };
    const current = level();
    if (current) return { kind: 'group', key: typeof current === 'number' ? 'level-' + current : current };
    return { kind: 'level' };
  };
  const action = () => {
    if (level() || filter() === 'weak') return 'Practicar trazos';
    if (paused()) return 'Continuar trazos';
    return plan()?.scheduled ? 'Repasar trazos' : 'Practicar trazos';
  };
  const detail = () => {
    if (filter() === 'weak') {
      if (level() || !counts().weak) return '';
      return counts().weak === 1 ? 'El que te cuesta' : `${Math.min(counts().weak, STUDY_RULES.writingRound)} que te cuestan`;
    }
    if (level() === OTHER_CHARACTERS) return 'Fuera de HSK';
    if (level() === HSK_CHARACTERS) return 'Todos los HSK';
    if (level()) return `HSK ${level()}`;
    if (paused()) return 'Sigue donde lo dejaste';
    const due = plan()?.scheduled ?? 0;
    const fresh = plan()?.newItems ?? 0;
    return [due ? plural(due, 'repaso', 'repasos') : '', fresh ? plural(fresh, 'nuevo', 'nuevos') : ''].filter(Boolean).join(' y ');
  };

  return (
    <div class="screen">
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h1 class="font-display text-2xl font-semibold leading-tight">Trazos</h1>
        <select class="h-11 max-w-full rounded-tile border border-line bg-surface px-2 text-sm" aria-label="Nivel de caracteres"
          value={level() ?? ''}
          onChange={event => {
            const value = event.currentTarget.value;
            const level = value === OTHER_CHARACTERS || value === HSK_CHARACTERS ? value : catalogLevels.find(row => row.level === Number(value))?.level;
            props.onBrowse({ page: 'caracteres', level });
          }}>
          <option value="">Todos</option>
          <option value={HSK_CHARACTERS}>Todos los HSK</option>
          <For each={catalogLevels}>{row => <option value={row.level}>HSK {row.level}</option>}</For>
          <option value={OTHER_CHARACTERS}>Fuera de HSK</option>
        </select>
      </div>
      <CharacterProgress counts={counts()} filter={filter()} onChange={filter => props.onBrowse({ page: 'caracteres', level: level(), filter })} />
      <Show when={characters.loading}><p role="status">Cargando caracteres…</p></Show>
      <Show when={!characters.loading && characters.latest === false}>
        <button type="button" class="btn-quiet h-11" onClick={() => void refetch()}>Faltan caracteres. Reintentar</button>
      </Show>
      <CharacterGrid groups={shown()} skills={skills()} position={props.browse.position}
        onRemember={position => props.onBrowse({ ...props.browse, position })} onWrite={props.onWriteOne} onOpen={open} empty={
        <p class="mt-8 text-center text-sm leading-relaxed text-ink-soft">
          Todavía no hay caracteres en este grupo.
        </p>
      } />
      <Show when={counts().all && (filter() === 'all' || filter() === 'weak')}>
        <Show when={detail()} fallback={
          <Show when={filter() === 'all'}>
            <p role="status" class="mt-2 shrink-0 text-center text-sm text-ink-soft">Todo al día. Si quieres seguir, toca un carácter y escríbelo.</p>
          </Show>
        }>
          <button type="button" class="btn-ink mt-2 h-16 shrink-0 flex-col gap-0.5 [@media(max-height:480px)]:h-12" onClick={() => props.onWrite(sessionFocus())}>
            <span class="leading-tight">{action()}</span>
            <span class="font-sans text-xs leading-tight tabular-nums opacity-85">{detail()}</span>
          </button>
        </Show>
      </Show>
      <Show when={selected()}>{item => (
        <CharacterDetailSheet character={item()} status={studyStatusOf(store.status(characterItemId(item().character)))}
          onOpenCharacter={open}
          onBack={path().length > 1 ? () => setPath(previous => previous.slice(0, -1)) : undefined}
          onStrokes={() => props.onWriteOne(item().character)} onClose={() => setPath([])} />
      )}</Show>
    </div>
  );
}
