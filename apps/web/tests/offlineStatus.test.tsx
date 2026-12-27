import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import OfflineStatus from '../src/components/OfflineStatus';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import { setVoiceMode } from '../src/utils/speech';
import * as packs from '../src/utils/levelPacks';

afterEach(() => {
  vi.restoreAllMocks();
  setVoiceMode('mainland');
  localStorage.clear();
});

it('waits for confirmation and keeps downloads separate from the study plan', () => {
  vocabularyStore.selectLists(['hsk-1']);
  const save = vi.spyOn(packs, 'saveStudyMedia').mockResolvedValue([]);
  render(() => <OfflineStatus />);
  const first = screen.getByRole('checkbox', { name: /^HSK 1/ }) as HTMLInputElement;
  const second = screen.getByRole('checkbox', { name: /^HSK 2/ }) as HTMLInputElement;
  const confirm = screen.getByRole('button', { name: 'Descargar selección' }) as HTMLButtonElement;
  expect(first.checked).toBe(true);
  fireEvent.click(first);
  expect(confirm.disabled).toBe(true);
  fireEvent.click(second);
  fireEvent.click(screen.getByRole('button', { name: 'Seleccionar HSK 1' }));
  expect(first.checked).toBe(true);
  expect(second.checked).toBe(false);
  fireEvent.click(second);
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  expect(save).toHaveBeenCalledWith(['hsk-1', 'hsk-2'], undefined, []);
  expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1']);
});

it('includes the active voice and only adds other recordings on confirmation', () => {
  vocabularyStore.selectLists(['hsk-1']);
  setVoiceMode('taiwan');
  const save = vi.spyOn(packs, 'saveStudyMedia').mockResolvedValue([]);
  render(() => <OfflineStatus />);
  const china = screen.getByRole('checkbox', { name: /China/ }) as HTMLInputElement;
  const taiwan = screen.getByRole('checkbox', { name: /Taiwán/ }) as HTMLInputElement;
  expect(taiwan.disabled && taiwan.checked).toBe(true);
  expect(china.checked).toBe(false);
  fireEvent.click(china);
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Descargar selección' }));
  expect(save).toHaveBeenCalledWith(['hsk-1'], undefined, ['mainland']);
  setVoiceMode('tts');
  expect(taiwan.disabled || taiwan.checked).toBe(false);
  expect(china.checked).toBe(true);
  expect(screen.getByText(/instala una voz en chino/)).toBeTruthy();
});
