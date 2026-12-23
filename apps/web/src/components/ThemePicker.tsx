import SegmentedPicker from './SegmentedPicker';
import { setThemePreference, themePreference, type ThemePreference } from '../utils/theme';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Automático' },
  { value: 'light', label: 'Día' },
  { value: 'dark', label: 'Noche' },
];

export default function ThemePicker(props: { class?: string }) {
  return <SegmentedPicker class={props.class} label="Aspecto" options={OPTIONS} value={themePreference()} onChange={setThemePreference} />;
}
