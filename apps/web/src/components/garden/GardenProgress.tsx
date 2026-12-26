import { createSignal, For, lazy, Show } from 'solid-js';
import { waters } from '../../data/waters';
import { createGarden, nextChange } from '../../utils/garden';
import type { HskLevel } from '../../types';
import { useLearningStore } from '../LearningStoreContext';
import TopBar from '../TopBar';
import TreeCanvas, { gardenTheme } from './TreeCanvas';

const GardenCard = lazy(() => import('./GardenCard'));

export default function GardenProgress(props: {
  level: HskLevel;
  onSelect: (level: HskLevel) => void;
  onBack: () => void;
  onFigures: () => void;
}) {
  const trees = createGarden(useLearningStore());
  const tree = () => trees()[props.level - 1];
  const night = gardenTheme();
  const [sharing, setSharing] = createSignal(false);
  return (
    <div class="screen">
      <TopBar title="Mi progreso" onBack={props.onBack} />
      <main class="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-6 no-scrollbar">
        <div class="tree-scene relative -mx-4 isolate overflow-hidden">
          <div class="mx-auto max-w-[min(100%,44dvh)]">
            <TreeCanvas tree={tree()} mode="detail" night={night()} />
          </div>
          <Show when={tree().stage === null}>
            <span class="tree-haze" aria-hidden="true" />
          </Show>
          <div
            class="absolute right-[5%] top-[7%] flex flex-col items-center font-hanzi text-3xl leading-none"
            lang="zh-CN"
            aria-hidden="true"
          >
            {tree().water.glyph}
            <span>树</span>
            <span class="mt-1 rounded-sm bg-seal px-0.5 py-1 text-base leading-none text-raised dark:text-paper">
              印
            </span>
          </div>
        </div>
        <section class="text-center" aria-live="polite" aria-atomic="true">
          <p class="eyebrow text-seal">
            HSK {props.level} · {tree().water.name}
          </p>
          <h1 class="my-1 font-display text-3xl font-semibold">{tree().label}</h1>
          <p class="text-sm font-semibold tabular-nums">
            {tree().written} de {tree().total} caracteres escritos de memoria
          </p>
          <div class="my-3 h-1.5 overflow-hidden rounded-full bg-ink/15" aria-hidden="true">
            <div
              class="h-full rounded-full bg-jade"
              style={{ width: (tree().written / tree().total) * 100 + '%' }}
            />
          </div>
          <p class="text-sm text-balance">{nextChange(tree())}</p>
          <p class="mt-2 text-sm text-ink-soft">
            {tree().mist.recalled}{' '}
            {tree().mist.recalled === 1 ? 'palabra recordada' : 'palabras recordadas'} ·{' '}
            {tree().flowers} de 4 flores
          </p>
        </section>
        <div
          class="mt-4 grid grid-cols-6 gap-0.5 border-t border-line pt-3"
          role="group"
          aria-label="Árboles por nivel"
        >
          <For each={waters}>
            {(water, i) => (
              <button
                type="button"
                class="rounded-xl border border-transparent py-1 aria-pressed:border-jade aria-pressed:bg-jade/10 aria-pressed:text-jade"
                aria-pressed={props.level === water.level}
                onClick={() => props.onSelect(water.level)}
                aria-label={`HSK ${water.level}, ${water.name}, ${trees()[i()].label}`}
              >
                <TreeCanvas tree={trees()[i()]} night={night()} mode="mini" />
                <span class="font-hanzi text-lg" lang="zh-CN">
                  {water.grade}
                </span>
              </button>
            )}
          </For>
        </div>
        <button type="button" class="btn-ink mt-4 h-12 w-full" onClick={props.onFigures}>
          Ver cifras
        </button>
        <button
          type="button"
          class="btn-ghost mt-1 h-12 w-full"
          aria-haspopup="dialog"
          onClick={() => setSharing(true)}
        >
          Compartir mi jardín
        </button>
        <details class="mt-2 border-t border-line text-sm text-ink-soft">
          <summary class="cursor-pointer py-3 font-semibold text-ink">
            ¿Cómo crece mi árbol?
          </summary>
          <p>
            La primera palabra de cada nivel descubre una semilla. Brota cuando escribes un carácter
            de memoria en un repaso sin pistas. Cada carácter cuenta una sola vez.
          </p>
          <p class="mt-2">
            Con 5 caracteres salen las primeras agujas y con 12, las primeras ramas. El árbol joven
            aparece al completar el 20 % del nivel. La copa se abre al 40 % y el árbol madura al 70
            %. Al completar el nivel, tu árbol milenario recibe el sello de su agua.
          </p>
          <p class="mt-2">
            Cada 10 caracteres dentro de una etapa aparece un grupo de agujas doradas. Vuelven a ser
            verdes al cambiar de etapa.
          </p>
          <p class="mt-2">
            La primera palabra que recuerdas otro día sin pistas abre una flor. Las demás se abren
            al recordar el 30 %, el 60 % y el 100 % del vocabulario.
          </p>
          <p class="mt-2">
            {tree().nextFlower
              ? `Te ${tree().nextFlower === 1 ? 'falta una palabra' : 'faltan ' + tree().nextFlower + ' palabras'} para la siguiente flor.`
              : 'Ya se han abierto las cuatro flores.'}
          </p>
        </details>
      </main>
      <Show when={sharing()}>
        <GardenCard trees={trees()} onClose={() => setSharing(false)} />
      </Show>
    </div>
  );
}
