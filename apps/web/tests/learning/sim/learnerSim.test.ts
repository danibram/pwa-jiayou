/**
 * Learner simulator. Not part of the suite: it runs only with SIM_SCRIPT set to a command file.
 *
 *   SIM_SCRIPT=path/to/commands.txt npx vitest run tests/learning/sim/learnerSim.test.ts
 *
 * It replays every command against the real store and session controller (fake IndexedDB, a clock
 * moved by hand, fixed seed and ids), so the same file always gives the same trace. It writes the
 * trace to SIM_OUT (default: the script path + ".out.txt").
 *
 * Commands, one per line (# starts a comment):
 *   start <today|more-words|review-all|weak>   open a session
 *   teach            on a lesson: "Enséñamela" if it asks, then Continuar
 *   know             on a lesson that asks: "Ya la sé"
 *   right | wrong    answer the card on screen right, or wrong ("No lo sé" / Olvidada)
 *   rate <again|hard|good|easy>   self-assessed card: show the answer and rate it
 *   pick-wrong       multiple choice: pick a wrong option (the card stays open)
 *   continue         Continuar on a result
 *   undo             undo the last answer
 *   auto <right|wrong> [n|all]   answer n cards (default all) the same way; lessons get "Enséñamela"
 *   wait <minutes>   move the clock
 *   nextday          close the session and move to 09:00 the next day
 *   status           print every item's FSRS state
 *
 * Every action on a card moves the clock SIM_CARD_SECONDS (default 15).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { firstWords as hsk1 } from '../../../src/data/seed';
import { isFunctionWord, type ItemContent, type WordEntry } from '@jiayou/learning/exercises';
import type { PoolItem } from '@jiayou/learning/sessions';
import { isTypedAnswerExercise } from '@jiayou/learning/production';
import type { ItemId, Rating, SchedulerState, SessionMode, Timestamp } from '@jiayou/learning/types';
import { createLearningSession, type LearningSession } from '../../../src/stores/learningSessionStore';
import { createLearningStore, type LearningStore } from '../../../src/stores/learningStore';
import { utcRule } from '@jiayou/learning/testing/scheduler';
import { rightOption, rightText, wrongOption } from '../stores/fixtures';

const SCRIPT = process.env.SIM_SCRIPT;
const POOL_SIZE = Number(process.env.SIM_POOL ?? 40);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const START: Timestamp = Date.UTC(2026, 10, 2, 9);
/** Time each action on a card takes, so learning steps can come due within a session. */
const CARD_MS = Number(process.env.SIM_CARD_SECONDS ?? 15) * 1000;

const vocabulary = (hsk1 as WordEntry[]).map((word) => ({ ...word }));
const poolWords = vocabulary.filter((word) => !isFunctionWord(word)).slice(0, POOL_SIZE);
const byId = new Map(poolWords.map((word) => [word.id, word]));
const itemOf = (word: WordEntry): ItemId => `word-meaning:${word.id}`;
const wordOf = (itemId: ItemId) => byId.get(itemId.slice('word-meaning:'.length));
const label = (itemId: ItemId) => {
  const word = wordOf(itemId);
  return word ? `${word.simplified} (${word.pinyin}, "${word.senses[0]?.text ?? ''}")` : itemId;
};

const fmtDelta = (ms: number) => {
  const sign = ms < 0 ? '-' : '+';
  const abs = Math.abs(ms);
  if (abs < HOUR) return `${sign}${Math.round(abs / MIN)}m`;
  if (abs < 2 * DAY) return `${sign}${(abs / HOUR).toFixed(1)}h`;
  return `${sign}${(abs / DAY).toFixed(1)}d`;
};
const fmtTime = (ms: number) => new Date(ms).toISOString().slice(5, 16).replace('T', ' ');

const describeState = (state: SchedulerState | null, now: Timestamp) => {
  if (!state) return 'no state';
  if (state.state === 'new') return `new, eligibleFrom=${state.eligibleFrom ?? 'null'}`;
  return `${state.state} due ${fmtDelta(state.dueAt - now)} (${fmtTime(state.dueAt)}) S=${state.stability.toFixed(2)}d D=${state.difficulty.toFixed(2)} reps=${state.reps} lapses=${state.lapses}`;
};

(SCRIPT ? describe : describe.skip)('learner simulator', () => {
  it('replays the script', async () => {
    const lines = readFileSync(SCRIPT!, 'utf8')
      .split('\n')
      .map((line) => line.replace(/#.*/, '').trim())
      .filter(Boolean);
    const out: string[] = [];
    const log = (line = '') => out.push(line);

    let now = START;
    let ids = 0;
    const factory = new IDBFactory();
    const resolveContent = (itemId: ItemId): ItemContent | null => {
      const word = wordOf(itemId);
      return word ? { kind: 'word', word } : null;
    };
    const pool = (): PoolItem[] => poolWords.map((word) => ({ itemId: itemOf(word), available: true, topicIds: word.topicIds }));
    const store: LearningStore = createLearningStore({
      indexedDB: factory,
      channel: null,
      locks: null,
      deviceId: () => 'sim',
      clock: () => now,
      dayRule: utcRule,
      newId: () => `sim-${++ids}`,
      speechAvailable: () => true,
      resolveContent,
      pool,
      vocabulary: () => vocabulary,
    });
    let session: LearningSession | null = null;
    let sessionCount = 0;
    let cardsAnswered = 0;

    const screen = (s: LearningSession): string => {
      const v = s.view;
      if (v.state === 'finished') return 'FINISHED';
      const sel = v.selection;
      const card = s.card();
      const head = `[${v.position + 1}/${v.total}] ${v.state}`;
      if (!sel) return `${head} (nothing on screen)`;
      const who = label(sel.itemId);
      if (sel.kind === 'exposure') {
        const lesson = v.lesson ? `lesson ${v.lesson.mode}${v.lesson.again ? ' "Otra vez"' : ''}` : 'exposure';
        const claim = v.canClaimKnown ? ' [Ya la sé available]' : v.claimsUsedUp ? ' [Ya la sé used up]' : '';
        return `${head} LESSON ${who} reason=${card?.reason} ${lesson}${claim}`;
      }
      const ex = sel.exercise;
      const kind = isTypedAnswerExercise(ex) ? `typed:${ex.rubric.id}` : ex.grading === 'automatic' ? `options(${ex.format})` : 'self-assessed';
      const extra = v.claimedCheck ? ' (check after "Ya la sé")' : '';
      const fb = v.feedback ? ` -> feedback outcome=${v.feedback.outcome} recorded=${v.feedback.recorded} rating=${v.feedback.rating ?? '-'} after=${v.after}` : '';
      return `${head} ${sel.prompt} ${kind} ${who} intent=${card?.intent} reason=${card?.reason}${extra}${v.revealed ? ' revealed' : ''}${fb}`;
    };

    const lastEventLine = (before: number) => {
      const events = store.events().slice(before);
      return events
        .map((event) => {
          const rating = 'rating' in event ? ` rating=${event.rating}` : '';
          const basis = 'basis' in event ? ` basis=${(event as { basis?: string }).basis}` : '';
          const reason = event.type === 'exposure' ? ` (${event.card.reason})` : '';
          return `    wrote ${event.type}${reason}${rating}${basis} for ${wordOf(event.itemId)?.simplified ?? event.itemId}; now ${describeState(store.state(event.itemId), now)}`;
        })
        .join('\n');
    };

    const settle = async (s: LearningSession) => {
      await s.idle();
    };

    const requireSession = () => {
      if (!session) throw new Error('No session open: use start');
      return session;
    };

    const answerOnce = async (s: LearningSession, outcome: 'right' | 'wrong') => {
      const v = s.view;
      const sel = v.selection;
      if (!sel) throw new Error('Nothing on screen');
      if (v.state === 'feedback') {
        s.actions.continue(v.cardKey);
        return;
      }
      if (sel.kind === 'exposure') {
        if (v.lesson?.mode === 'ask') s.actions.openLesson(v.cardKey);
        s.actions.continue(s.view.cardKey);
        return;
      }
      const ex = sel.exercise;
      if (isTypedAnswerExercise(ex)) s.actions.answer({ answer: outcome === 'right' ? rightText(ex) : null });
      else if (ex.grading === 'automatic') {
        if (outcome === 'right') s.actions.answer({ optionId: rightOption(s) });
        else s.actions.answer({ answer: null, optionId: null });
      } else {
        s.actions.reveal();
        s.actions.selfAssess(outcome === 'right' ? 'good' : 'again');
      }
    };

    const step = async (cmd: string, args: string[]) => {
      const before = store.events().length;
      const s = cmd === 'start' || cmd === 'wait' || cmd === 'nextday' || cmd === 'status' ? null : requireSession();
      const shown = s ? screen(s) : '';
      if (s && cmd !== 'auto') now += CARD_MS;
      switch (cmd) {
        case 'start': {
          const mode = (args[0] ?? 'today') as SessionMode;
          const plan = store.previewPlan(mode);
          log(`== ${fmtTime(now)} start ${mode}: pendingToday=${store.pendingToday()} newLeftToday=${store.newBudget(mode).left} pendingTomorrow=${store.pendingTomorrow()}`);
          if (plan) log(`   plan counts ${JSON.stringify(plan.counts)}`);
          if (plan?.leftOut?.length) log(`   left out ${JSON.stringify(plan.leftOut).slice(0, 300)}`);
          session = createLearningSession({ store, mode, seed: 7 + sessionCount++, resume: false, flashMs: 0 });
          await session.ready;
          log(`   ${screen(session)}`);
          return;
        }
        case 'wait':
          now += Number(args[0] ?? 0) * MIN;
          log(`== wait ${args[0]}m -> ${fmtTime(now)}`);
          return;
        case 'nextday': {
          if (session) logSummary(session);
          session = null;
          now = Math.floor(now / DAY) * DAY + DAY + 9 * HOUR;
          log(`\n======== ${fmtTime(now)} next day ========`);
          return;
        }
        case 'status':
          logStatus();
          return;
        case 'teach':
          if (s!.view.lesson?.mode === 'ask') s!.actions.openLesson(s!.view.cardKey);
          s!.actions.continue(s!.view.cardKey);
          break;
        case 'know':
          s!.actions.knowIt(s!.view.cardKey);
          break;
        case 'right':
        case 'wrong':
          await answerOnce(s!, cmd);
          break;
        case 'rate':
          if (!s!.view.revealed) s!.actions.reveal();
          s!.actions.selfAssess(args[0] as Rating);
          break;
        case 'pick-wrong':
          s!.actions.answer({ optionId: wrongOption(s!) });
          break;
        case 'continue':
          s!.actions.continue(s!.view.cardKey);
          break;
        case 'undo':
          s!.actions.undoLast();
          break;
        case 'auto': {
          const outcome = (args[0] ?? 'right') as 'right' | 'wrong';
          const limit = args[1] && args[1] !== 'all' ? Number(args[1]) : Infinity;
          let done = 0;
          while (s!.view.state !== 'finished' && done < limit) {
            const atStart = store.events().length;
            const line = screen(s!);
            const wasFeedback = s!.view.state === 'feedback';
            now += CARD_MS;
            await answerOnce(s!, outcome);
            await settle(s!);
            if (!wasFeedback) {
              done++;
              cardsAnswered++;
              log(`  ${line}`);
              log(`    => ${outcome}: ${screen(s!).replace(/^\[\d+\/\d+\] /, '')}`);
              const wrote = lastEventLine(atStart);
              if (wrote) log(wrote);
            }
          }
          return;
        }
        default:
          throw new Error(`Unknown command ${cmd}`);
      }
      await settle(s!);
      cardsAnswered++;
      log(`  ${shown}`);
      log(`    => ${cmd}${args.length ? ' ' + args.join(' ') : ''}: ${screen(s!).replace(/^\[\d+\/\d+\] /, '')}`);
      const wrote = lastEventLine(before);
      if (wrote) log(wrote);
    };

    const logSummary = (s: LearningSession) => {
      const summary = s.summary();
      log(`-- session summary: recorded ${JSON.stringify(summary.recorded)} alreadyKnown=${summary.alreadyKnown}`);
      for (const item of summary.items) {
        const results = item.results.map((r) => `${r.recorded}:${r.outcome}${r.rating ? `/${r.rating}` : ''}`).join(', ');
        log(`   ${wordOf(item.itemId)?.simplified}: ${results || '(lesson only)'} next=${item.dueAt ? fmtDelta(item.dueAt - now) : 'none'} taught=${item.taught}`);
      }
      log(`   pendingTomorrow=${store.pendingTomorrow()}`);
    };

    const logStatus = () => {
      log(`== status at ${fmtTime(now)} (day ${store.today()})`);
      for (const word of poolWords) {
        const itemId = itemOf(word);
        const state = store.state(itemId);
        if (!state || (state.state === 'new' && state.eligibleFrom === null && store.history(itemId).length === 0)) continue;
        log(`   ${word.simplified.padEnd(4, '　')} ${describeState(state, now)} status=${store.status(itemId)}`);
      }
    };

    for (const line of lines) {
      const [cmd, ...args] = line.split(/\s+/);
      try {
        await step(cmd, args);
      } catch (error) {
        log(`!! ${line}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    log('\n======== now ========');
    // The commands assign it inside `step`, which TypeScript does not follow.
    const open = session as LearningSession | null;
    if (open) {
      log(`screen: ${screen(open)}`);
      if (open.view.state === 'finished') logSummary(open);
    } else log('no session open');
    logStatus();
    log(`cards acted on: ${cardsAnswered}`);

    const text = out.join('\n');
    writeFileSync(process.env.SIM_OUT ?? `${SCRIPT}.out.txt`, text);
    store.close();
  }, 600_000);
});
