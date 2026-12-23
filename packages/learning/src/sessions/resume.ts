import type { LocalDayRule } from '../scheduler/index.ts';
import type { SessionState, Timestamp } from '../types.ts';

/**
 * Whether a stored session can go on now. Hoy is the plan of one day: on another day its answers are
 * already in the log and the rest is planned again with what is due then. So is the round of a list:
 * a character traced yesterday may be due today, and a word met yesterday is asked for its meaning
 * before any other question. The other sessions go on.
 */
export const canResume = (session: Pick<SessionState, 'mode' | 'scope' | 'startedAt'>, now: Timestamp, dayRule: LocalDayRule): boolean =>
  !(session.mode === 'today' || session.scope?.kind === 'topics') || dayRule.localDay(session.startedAt) === dayRule.localDay(now);
