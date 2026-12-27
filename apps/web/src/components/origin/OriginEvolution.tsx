import { hasResources, drawingFor } from '../../utils/resourceFiles';
import { For, Show } from 'solid-js';
import Icon from '../Icon';
import type { Origin } from './forms';

const images: Record<string, string> = import.meta.env.VITE_KONAE_FILES_ONLY === '1' ? {} : import.meta.glob<string>('./forms/*.svg', { eager: true, import: 'default', query: '?raw' });
const scripts = new Map(Object.entries({ oracle: 'Hueso', bronze: 'Bronce', seal: 'Sello', bigseal: 'Liushutong', variant: 'Variante' }));
const separateOrigins = new Set(['丑', '余', '于', '广', '若']);
const sources = new Map(Object.entries({
  'glyphwiki.org': 'GlyphWiki',
  'github.com': 'Kaiyuan',
  'commons.wikimedia.org': 'Wikimedia Commons',
  'cup.cuhk.edu.hk': 'Editorial de la CUHK',
  'chardb.iis.sinica.edu.tw': 'Academia Sínica',
  'xiaoxue.iis.sinica.edu.tw': 'Academia Sínica',
  'ctext.org': 'Diccionario Kangxi',
  'dict.revised.moe.edu.tw': 'Diccionario de Taiwán',
  'dict.variants.moe.edu.tw': 'Diccionario de variantes',
  'dlbs.liberal.ntu.edu.tw': 'Universidad Nacional de Taiwán',
  'www.dong-chinese.com': 'Dong Chinese',
  'zdic.net': 'Hàndiǎn',
}));

function inscription(id: string, description: string, credit?: string) {
  const label = scripts.get(id.split('-')[1]);
  const drawing = hasResources() ? drawingFor(id) : images['./forms/' + id + '.svg'];
  if (!drawing) throw new Error('Grafía no disponible: ' + id);
  const image = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drawing);
  const source = credit ?? 'https://commons.wikimedia.org/wiki/File:' + id + '.svg';
  return { label, description, image, source };
}

function modern(glyph: string, label: string) {
  return { label, glyph, description: glyph };
}

export default function OriginEvolution(props: { origin: Origin }) {
  const { char, reference, traditional, extra, descriptions } = props.origin;
  const inscriptions = props.origin.images.map((id, i) => inscription(id, descriptions[i], props.origin.credits?.[id]));
  const compareFirst = separateOrigins.has(char) || /-(variant|bigseal)$/.test(props.origin.images[0] ?? '');
  const forms = [
    ...inscriptions,
    ...(traditional ? [modern(traditional, 'Tradicional')] : []),
    modern(char, traditional ? 'Simplificado' : 'Actual'),
  ];
  const links = [
    { label: 'Historia de ' + reference + ' · CUHK', href: 'https://humanum.arts.cuhk.edu.hk/Lexis/lexi-mf/search.php?word=' + reference },
    ...inscriptions.map(form => {
      const { hostname } = new URL(form.source);
      return { label: form.label + ' · ' + (sources.get(hostname) ?? hostname), href: form.source };
    }),
  ];
  if (extra) {
    const url = new URL(extra);
    const label = url.hostname === 'humanum.arts.cuhk.edu.hk'
      ? 'Historia de ' + url.searchParams.get('word') + ' · CUHK'
      : sources.get(url.hostname) ?? url.hostname;
    links.push({ label, href: extra });
  }
  return (
    <div>
      <div class="mx-auto flex max-w-sm items-center justify-center py-2" role="group" aria-label="Etapas de la escritura">
        <For each={forms}>{(form, i) => (
          <>
            <Show when={i() > 0}>
              <Show when={i() !== 1 || !compareFirst} fallback={<span class="h-10 border-l border-line" />}>
                <Icon name="next" size={14} class="shrink-0 text-ink-faint" />
              </Show>
            </Show>
            <div class="flex min-w-0 max-w-36 flex-1 flex-col items-center gap-2 text-xs">
              <span class="grid aspect-square w-4/5 max-w-[4.5rem] place-items-center" role="img"
                aria-label={form.label + ' · ' + form.description}>
                {'image' in form
                  ? <span class="block size-full bg-seal" style={{ mask: `url("${form.image}") center / contain no-repeat` }} />
                  : <svg viewBox="0 0 100 100" class="size-full fill-current" aria-hidden="true">
                      <text x="50" y="84" text-anchor="middle" font-size="102" class="font-hanzi" lang="zh">{form.glyph}</text>
                    </svg>}
              </span>
              <span class="text-ink-soft">{form.label}</span>
            </div>
          </>
        )}</For>
      </div>
      <details class="mt-1 border-t border-line/60 text-xs text-ink-soft">
        <summary class="cursor-pointer py-3.5">Fuentes</summary>
        <For each={links}>{link => (
          <a class="block py-3 text-jade underline" target="_blank" rel="noopener noreferrer" href={link.href}>
            {link.label} ↗
          </a>
        )}</For>
      </details>
    </div>
  );
}
