import { describe, expect, it } from 'vitest';
import { MS_PER_MINUTE } from '../../shared';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  createInitialPomodoroState,
  getPomodoroRemainingMs,
  getPomodoroSnapshot,
  reducePomodoro,
  validatePomodoroState,
} from '../index';

describe('domain/pomodoro', () => {
  it('progresses through work, short breaks, and long break every N work cycles', () => {
    const clock = new FakeTimeProvider(1_700_300_000_000);
    let state = createInitialPomodoroState({
      workDurationMs: 25 * MS_PER_MINUTE,
      shortBreakDurationMs: 5 * MS_PER_MINUTE,
      longBreakEnabled: true,
      longBreakDurationMs: 15 * MS_PER_MINUTE,
      longBreakInterval: 4,
    });

    const recordedKinds: string[] = [];

    // Run 4 complete work cycles with breaks between them
    for (let cycle = 1; cycle <= 4; cycle += 1) {
      expect(state.phase).toBe('work');
      state = reducePomodoro(state, { type: 'START' }, clock.now()).state;
      clock.advanceBy(25 * MS_PER_MINUTE);
      const workDone = reducePomodoro(state, { type: 'TICK' }, clock.now());
      expect(workDone.phaseCompleted).toBe(true);
      expect(workDone.completedPhase).toBe('work');
      if (workDone.completedSession) {
        recordedKinds.push(workDone.completedSession.kind);
      }
      state = workDone.state;

      if (cycle < 4) {
        expect(state.phase).toBe('short-break');
        state = reducePomodoro(state, { type: 'START' }, clock.now()).state;
        clock.advanceBy(5 * MS_PER_MINUTE);
        const breakDone = reducePomodoro(state, { type: 'TICK' }, clock.now());
        expect(breakDone.phaseCompleted).toBe(true);
        if (breakDone.completedSession) {
          recordedKinds.push(breakDone.completedSession.kind);
        }
        state = breakDone.state;
      } else {
        // After 4th work cycle -> Long Break!
        expect(state.phase).toBe('long-break');
        expect(state.phaseDurationMs).toBe(15 * MS_PER_MINUTE);
      }
    }

    // Complete Long Break -> returns to Work and resets long-break cycle counter
    state = reducePomodoro(state, { type: 'START' }, clock.now()).state;
    clock.advanceBy(15 * MS_PER_MINUTE);
    const longBreakDone = reducePomodoro(state, { type: 'TICK' }, clock.now());
    state = longBreakDone.state;

    expect(state.phase).toBe('work');
    expect(state.workCyclesSinceLongBreak).toBe(0);
    expect(state.completedWorkCount).toBe(4);
    expect(state.completedShortBreakCount).toBe(3);
    expect(state.completedLongBreakCount).toBe(1);
    expect(state.totalWorkMs).toBe(100 * MS_PER_MINUTE);
    expect(state.totalBreakMs).toBe(30 * MS_PER_MINUTE);
    expect(recordedKinds).toEqual([
      'pomodoro-work',
      'pomodoro-break',
      'pomodoro-work',
      'pomodoro-break',
      'pomodoro-work',
      'pomodoro-break',
      'pomodoro-work',
    ]);
  });

  it('handles pause/resume, reload recovery, and disabling long breaks', () => {
    const clock = new FakeTimeProvider(1_700_400_000_000);
    let state = createInitialPomodoroState({
      workDurationMs: 20 * MS_PER_MINUTE,
      shortBreakDurationMs: 5 * MS_PER_MINUTE,
      longBreakEnabled: false,
      longBreakDurationMs: 15 * MS_PER_MINUTE,
      longBreakInterval: 2,
    });

    state = reducePomodoro(state, { type: 'START' }, clock.now()).state;
    clock.advanceBy(7 * MS_PER_MINUTE);

    // Pause -> verify blinking & exact remaining time
    state = reducePomodoro(state, { type: 'PAUSE' }, clock.now()).state;
    expect(getPomodoroSnapshot(state, clock.now()).isBlinking).toBe(true);
    expect(getPomodoroRemainingMs(state, clock.now())).toBe(13 * MS_PER_MINUTE);

    // Resume -> simulate tab reload 15 minutes later (finished 2 min ago)
    clock.advanceBy(3 * MS_PER_MINUTE);
    state = reducePomodoro(state, { type: 'START' }, clock.now()).state;
    const persisted = JSON.stringify(state);

    clock.advanceBy(15 * MS_PER_MINUTE);
    const validated = validatePomodoroState(JSON.parse(persisted));
    expect(validated.ok).toBe(true);
    if (!validated.ok) {
      return;
    }

    const synced = reducePomodoro(validated.value, { type: 'TICK' }, clock.now());
    expect(synced.phaseCompleted).toBe(true);
    expect(synced.state.phase).toBe('short-break');

    // Even after 2nd work cycle with longBreakEnabled=false, next is short-break
    let s2 = reducePomodoro(synced.state, { type: 'NEXT_PHASE' }, clock.now()).state;
    expect(s2.phase).toBe('work');
    s2 = reducePomodoro(s2, { type: 'START' }, clock.now()).state;
    clock.advanceBy(20 * MS_PER_MINUTE);
    s2 = reducePomodoro(s2, { type: 'TICK' }, clock.now()).state;
    expect(s2.phase).toBe('short-break');
  });
});
