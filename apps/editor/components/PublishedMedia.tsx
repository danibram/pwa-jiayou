import { markTones } from '@jiayou/chinese';
import { createResource, createSignal, For, Show } from 'solid-js';
import { dictionaryAction } from '@jiayou/content';
import { useEditor } from '../lib/store';

interface Asset {
  kind: 'audio' | 'strokes' | 'form';
  position: number;
  character: string | null;
  asset_key: string;
}

function describeAssets(assets: Asset[]) {
  const groups = new Map<number, Asset[]>();
  for (const asset of assets) {
    const group = groups.get(asset.position) ?? [];
    group.push(asset);
    groups.set(asset.position, group);
  }
  return [...groups.values()].map(group => {
    const glyph = group.find(asset => asset.character)?.character;
    const audio = group.filter(asset => asset.kind === 'audio');
    const forms = group.filter(asset => asset.kind === 'form');
    const readings = [...new Set(audio.map(asset => markTones(asset.asset_key)))].join(', ');
    return [
      glyph,
      audio.length ? `${readings} · ${audio.length} ${audio.length === 1 ? 'voz' : 'voces'}` : 'Sin audio',
      glyph && (group.some(asset => asset.kind === 'strokes') ? 'Trazos disponibles' : 'Sin trazos'),
      forms.length && `${forms.length} ${forms.length === 1 ? 'grafía histórica' : 'grafías históricas'}`,
    ].filter(Boolean).join(' · ');
  });
}

export function PublishedMedia(props: { id: string }) {
  const editor = useEditor();
  const [open, setOpen] = createSignal(false);
  const [rows] = createResource(
    () => {
      const revision = editor.mediaRevision();
      return open() && revision ? { revision, id: props.id } : false;
    },
    async input => {
      try {
        const assets = await dictionaryAction('media', input);
        if (!Array.isArray(assets)) throw Error();
        return assets.length ? describeAssets(assets) : ['Sin recursos publicados.'];
      } catch {
        return ['No se pudieron consultar los recursos.'];
      }
    },
  );
  return <Show when={editor.mediaRevision()}>
    <details class="hint" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Recursos publicados</summary>
      <Show when={!rows.loading} fallback="Consultando recursos…">
        <For each={rows()}>{line => <p>{line}</p>}</For>
      </Show>
    </details>
  </Show>;
}
