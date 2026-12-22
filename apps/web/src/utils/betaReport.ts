import { firstRecalls, recallSummary } from '@jiayou/learning/progress';
import { addLocalDays, liveEvents } from '@jiayou/learning/scheduler';
import type { LearningEvent, LocalDay } from '@jiayou/learning/types';
import { KEYS } from '../persistence/keys';
import { storage } from '../persistence/keyValue';

export function recordBetaDay(day: LocalDay, completed = false) {
  if (import.meta.env.VITE_PRIVATE_BETA !== '1') return;
  try {
    if (!storage.read(KEYS.betaStart)) storage.write(KEYS.betaStart, day);
    if (completed && !storage.read(KEYS.betaFinished)) storage.write(KEYS.betaFinished, day);
  } catch {
    return;
  }
}

export function betaReport(events: readonly LearningEvent[], start: LocalDay, completed: LocalDay | null, today = addLocalDays(start, 13)) {
  const second = addLocalDays(start, 7);
  const end = addLocalDays(start, 13);
  const dayNumber = (day: LocalDay) => 1 + (Date.parse(day) - Date.parse(start)) / 86_400_000;
  const log = liveEvents(events).filter(event => event.localDay >= start && event.localDay <= end);
  const days = new Set(log.filter(event => event.type === 'practice' || event.type === 'scheduled-review').map(event => event.localDay));
  const firstDays = [...days].filter(day => day < second).length;
  const rows = firstRecalls(events).filter(row => row.localDay >= start && row.localDay <= end);
  const score = recallSummary(rows, end);
  const count = (n: number) => n === 1 ? '1 día' : n + ' días';
  return [
    today < end ? `Resumen parcial del día ${dayNumber(today)} de 14.` : '',
    completed && completed >= start && completed <= end ? `Completé mi primera sesión de Hoy el día ${dayNumber(completed)}.` : 'Sin cierre de Hoy registrado.',
    rows[0] ? `Hice mi primer repaso el día ${dayNumber(rows[0].localDay)}.` : 'Sin repasos en días posteriores.',
    today < second ? `Respondí ${count(firstDays)} la primera semana.` :
      `Respondí ${count(firstDays)} la primera semana y ${count(days.size - firstDays)} la segunda.`,
    score.total ? `En la segunda semana recordé el significado a la primera en ${score.recalled} de ${score.total} repasos.` : '',
  ].filter(Boolean).join(' ');
}

export function readBetaReport(events: readonly LearningEvent[], today: LocalDay) {
  try {
    const start = storage.read(KEYS.betaStart);
    const valid = (value: string | null): value is LocalDay => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const completed = storage.read(KEYS.betaFinished);
    if (valid(start)) return betaReport(events, start, valid(completed) ? completed : null, today);
  } catch {
    return null;
  }
  return null;
}
