import { afterEach, expect, it, vi } from 'vitest';
import { editorAccess } from '../src/konae.ts';

afterEach(() => { vi.unstubAllGlobals(); });

it('requires a grant for the signed-in user and checks it again after revocation', async () => {
  const session = vi.fn().mockResolvedValue({ userId: 'ana', role: 'member' });
  const call = vi.fn().mockResolvedValue([{ user_id: 'ana' }]);
  vi.stubGlobal('miniapp', { auth: { session }, actions: { call } });
  expect(await editorAccess('another')).toBe('forbidden');
  expect(call).not.toHaveBeenCalled();
  expect(await editorAccess('ana')).toBe('editor');
  expect(call).toHaveBeenCalledWith('dictionary.editor');
  call.mockResolvedValueOnce([]);
  expect(await editorAccess()).toBe('forbidden');
  call.mockResolvedValueOnce([{ user_id: 'another' }]);
  expect(await editorAccess()).toBe('forbidden');
  call.mockRejectedValueOnce(Error('offline'));
  expect(await editorAccess()).toBe('unavailable');
});

it('does not request the editor for anonymous visitors', async () => {
  expect(await editorAccess()).toBe('unavailable');
  const session = vi.fn().mockResolvedValue({ userId: 'anonymous', role: 'anonymous' });
  const call = vi.fn();
  vi.stubGlobal('miniapp', { auth: { session }, actions: { call } });
  expect(await editorAccess()).toBe('sign-in');
  expect(call).not.toHaveBeenCalled();
});
