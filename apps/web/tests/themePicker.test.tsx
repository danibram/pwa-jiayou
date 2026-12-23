import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, it } from 'vitest';
import ThemePicker from '../src/components/ThemePicker';
import { setThemePreference, themePreference } from '../src/utils/theme';

afterEach(() => { setThemePreference('system'); localStorage.clear(); });

it('names the three looks and applies the one picked', () => {
  render(() => <ThemePicker />);
  expect(screen.getByRole('radio', { name: 'Automático' })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: 'Noche' }));
  expect(themePreference()).toBe('dark');
  expect(screen.getByRole('radio', { name: 'Noche' })).toBeChecked();
});
