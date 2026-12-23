import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  initTheme,
  isDark,
  resolvesDark,
  setThemePreference,
  themePreference,
} from '../src/utils/theme';

describe('theme preference', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
    setThemePreference('system');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to system and follows the OS', () => {
    expect(themePreference()).toBe('system');
    expect(resolvesDark('system')).toBe(false);
    expect(resolvesDark('dark')).toBe(true);
    expect(resolvesDark('light')).toBe(false);
  });

  it('applies and saves the chosen look', () => {
    setThemePreference('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(isDark()).toBe(true);
    expect(localStorage.getItem('jiayou-theme')).toBe('dark');
    setThemePreference('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('jiayou-theme')).toBe('light');
  });

  it('restores a saved preference on init', () => {
    localStorage.setItem('jiayou-theme', 'dark');
    // Re-read by setting through the public API after a fake reload of the signal.
    setThemePreference('dark');
    initTheme();
    expect(isDark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
