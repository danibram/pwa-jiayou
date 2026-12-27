import { createRoot } from 'solid-js';
import { expect, it, vi } from 'vitest';
import { createEditorStore } from '../lib/store';

it('requires Konae even if a stale snapshot is available as a static file', async () => {
  const request = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
  vi.stubGlobal('fetch', request);
  const { editor, dispose } = createRoot(dispose => ({ editor: createEditorStore(), dispose }));
  try {
    await editor.load();
    expect(editor.ready()).toBe(false);
    expect(editor.error()).toContain('Konae');
    expect(request).not.toHaveBeenCalled();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});
