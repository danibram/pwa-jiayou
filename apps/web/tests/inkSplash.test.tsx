import { cleanup, render } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { createStore } from 'solid-js/store';
import { afterEach, expect, it, vi } from 'vitest';
import LearningSessionShell from '../src/components/learning/LearningSessionShell';
import type { LearningSessionActions, LearningSessionView } from '../src/components/learning/types';
import InkSplash, { praiseFor } from '../src/components/learning/InkSplash';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('stamps the seal on runs of 3, 5 and every 10', () => {
  expect([1, 2, 4, 9, 11, 15].map(praiseFor)).toEqual(Array(6).fill(undefined));
  expect([3, 5, 10, 20, 30].map((streak) => praiseFor(streak)?.hanzi)).toEqual(['好', '真棒', '太棒了', '太棒了', '太棒了']);
});

it('splashes when the run grows, not on opening, on a miss or on undo, and cleans up', () => {
  vi.useFakeTimers();
  const [streak, setStreak] = createSignal(4);
  const { container } = render(() => <InkSplash streak={streak()} />);
  const splashes = () => container.querySelectorAll('.splash').length;
  expect(splashes()).toBe(0);
  setStreak(5);
  expect(splashes()).toBe(1);
  expect(container.querySelector('.praise-seal')).toHaveTextContent('真棒');
  setStreak(4);
  setStreak(0);
  expect(splashes()).toBe(1);
  vi.advanceTimersByTime(2000);
  expect(splashes()).toBe(0);
});

it('stays quiet when a session opens with a run already stored', () => {
  const [state, setState] = createStore({ view: { state: 'loading', selection: null } as unknown as LearningSessionView, streak: 0 });
  const { container } = render(() => <LearningSessionShell view={state.view} actions={{} as LearningSessionActions} streak={state.streak}><p /></LearningSessionShell>);
  setState({ view: { state: 'presenting' } as LearningSessionView, streak: 3 });
  expect(container.querySelector('.splash')).toBeNull();
  setState('streak', 4);
  expect(container.querySelector('.splash')).not.toBeNull();
});
