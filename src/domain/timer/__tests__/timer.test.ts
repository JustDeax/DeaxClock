import { describe, expect, it } from 'vitest';
import { MS_PER_MINUTE, MS_PER_SECOND, parseJsonSafe } from '../../shared';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  DEFAULT_SAVED_TIMERS,
  createInitialTimerState,
  getTimerRemainingMs,
  getTimerSnapshot,
  reduceTimer,
  validateTimerState,
} from '../index';

describe('domain/timer', () => {
  it('supports barrel configuration, pause/resume without drift, and blinking state', () => {
    const clock = new FakeTimeProvider(1_700_000_000_000);
    let state = createInitialTimerState(0);

    // Clamp barrels: hours 0..99, minutes 0..59, seconds 0..59
    state = reduceTimer(
      state,
      { type: 'SET_DURATION_PARTS', parts: { hours: 0, minutes: 2, seconds: 30 } },
      clock.now(),
    ).state;
    expect(state.configuredDurationMs).toBe(150_000);
    expect(getTimerSnapshot(state, clock.now()).barrelsActive).toBe(true);

    // Start at t = 0
    state = reduceTimer(state, { type: 'START' }, clock.now()).state;
    expect(state.status).toBe('running');
    expect(state.targetEndAtMs).toBe(1_700_000_150_000);
    expect(getTimerSnapshot(state, clock.now()).barrelsActive).toBe(false);

    // Advance 45.25s and pause
    clock.advanceBy(45_250);
    state = reduceTimer(state, { type: 'PAUSE' }, clock.now()).state;
    expect(state.status).toBe('paused');
    expect(state.remainingAtPauseMs).toBe(104_750);
    const pausedSnapshot = getTimerSnapshot(state, clock.now());
    expect(pausedSnapshot.isBlinking).toBe(true);
    expect(pausedSnapshot.barrelsActive).toBe(true);

    // Wait 10 minutes while paused -> remaining must not change!
    clock.advanceBy(10 * MS_PER_MINUTE);
    expect(getTimerRemainingMs(state, clock.now())).toBe(104_750);

    // Resume and advance 54.75s -> exactly 50s left
    state = reduceTimer(state, { type: 'START' }, clock.now()).state;
    clock.advanceBy(54_750);
    expect(getTimerRemainingMs(state, clock.now())).toBe(50_000);
    expect(getTimerSnapshot(state, clock.now()).displayParts).toEqual({
      hours: 0,
      minutes: 0,
      seconds: 50,
      milliseconds: 0,
    });

    // Advance remaining 50s -> finishes and emits session
    clock.advanceBy(50_000);
    const finished = reduceTimer(state, { type: 'TICK' }, clock.now());
    expect(finished.justFinished).toBe(true);
    expect(finished.state.status).toBe('finished');
    expect(finished.completedSession?.source).toBe('timer');
    expect(finished.completedSession?.durationMs).toBe(150_000);
  });

  it('recovers accurately after page reload mid-countdown and after offline expiration', () => {
    const clock = new FakeTimeProvider(1_700_100_000_000);
    let state = createInitialTimerState(5 * MS_PER_MINUTE);
    state = reduceTimer(state, { type: 'START' }, clock.now()).state;

    // Simulate persisting to storage and closing tab
    const serialized = JSON.stringify(state);

    // Case 1: Reload 2 minutes later (timer still running)
    clock.advanceBy(2 * MS_PER_MINUTE);
    const parsed = parseJsonSafe(serialized);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    const restored = validateTimerState(parsed.value);
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    const midSync = reduceTimer(restored.value, { type: 'TICK' }, clock.now());
    expect(midSync.justFinished).toBe(false);
    expect(midSync.state.status).toBe('running');
    expect(getTimerRemainingMs(midSync.state, clock.now())).toBe(3 * MS_PER_MINUTE);

    // Case 2: Reload 10 minutes later (timer finished 7 minutes ago while tab was closed)
    clock.advanceBy(10 * MS_PER_MINUTE);
    const expiredSync = reduceTimer(midSync.state, { type: 'TICK' }, clock.now());
    expect(expiredSync.justFinished).toBe(true);
    expect(expiredSync.state.status).toBe('finished');
    // Exact completion timestamp must be targetEndAtMs, NOT the late reload timestamp
    expect(expiredSync.state.completedAtMs).toBe(1_700_100_000_000 + 5 * MS_PER_MINUTE);
    expect(expiredSync.completedSession?.endedAt).toBe(
      1_700_100_000_000 + 5 * MS_PER_MINUTE,
    );
    expect(expiredSync.completedSession?.durationMs).toBe(5 * MS_PER_MINUTE);
  });

  it('manages saved timers (add, rename, start, delete) cleanly', () => {
    const clock = new FakeTimeProvider(1_700_200_000_000);
    let state = createInitialTimerState(3 * MS_PER_MINUTE, []);

    state = reduceTimer(
      state,
      { type: 'SAVE_CURRENT_TIMER', id: 'tea', name: 'Green Tea' },
      clock.now(),
    ).state;
    expect(state.savedTimers).toHaveLength(1);

    state = reduceTimer(
      state,
      { type: 'START_SAVED_TIMER', id: 'tea' },
      clock.now(),
    ).state;
    expect(state.status).toBe('running');
    expect(state.activeLabel).toBe('Green Tea');

    state = reduceTimer(
      state,
      { type: 'RENAME_SAVED_TIMER', id: 'tea', name: 'Matcha Tea' },
      clock.now(),
    ).state;
    expect(state.savedTimers[0]?.name).toBe('Matcha Tea');
    expect(state.activeLabel).toBe('Matcha Tea');

    clock.advanceBy(3 * MS_PER_MINUTE + MS_PER_SECOND);
    const done = reduceTimer(state, { type: 'TICK' }, clock.now());
    expect(done.completedSession?.label).toBe('Matcha Tea');

    const deleted = reduceTimer(
      done.state,
      { type: 'DELETE_SAVED_TIMER', id: 'tea' },
      clock.now(),
    ).state;
    expect(deleted.savedTimers).toHaveLength(0);
  });

  it('initializes with DEFAULT_SAVED_TIMERS and supports REORDER_SAVED_TIMERS', () => {
    const clock = new FakeTimeProvider(1_700_250_000_000);
    const initial = createInitialTimerState();

    expect(initial.savedTimers).toEqual(DEFAULT_SAVED_TIMERS);
    expect(initial.savedTimers).toHaveLength(3);
    expect(initial.savedTimers.every((preset) => preset.createdAt === 0)).toBe(true);
    expect(validateTimerState(initial).ok).toBe(true);

    const [first, second, third] = initial.savedTimers;
    expect(first && second && third).toBeTruthy();
    if (!first || !second || !third) {
      return;
    }

    // Reorder with partial + unknown + duplicate IDs; omitted IDs stay at the end
    const reordered = reduceTimer(
      initial,
      {
        type: 'REORDER_SAVED_TIMERS',
        orderedIds: [third.id, 'missing-id', first.id, third.id],
      },
      clock.now(),
    ).state;

    expect(reordered.savedTimers.map((t) => t.id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
    // Original state remains untouched
    expect(initial.savedTimers.map((t) => t.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);

    // No-op reorder returns exact same state reference
    const same = reduceTimer(
      reordered,
      {
        type: 'REORDER_SAVED_TIMERS',
        orderedIds: [third.id, first.id, second.id],
      },
      clock.now(),
    ).state;
    expect(same).toBe(reordered);
  });

  it('rejects invalid timer states during validation', () => {
    const missingTarget = validateTimerState({
      schemaVersion: 1,
      status: 'running',
      configuredDurationMs: 60_000,
      startedAtMs: 1000,
      targetEndAtMs: null,
      remainingAtPauseMs: 60_000,
      completedAtMs: null,
      activeSavedTimerId: null,
      activeLabel: null,
      savedTimers: [],
    });
    expect(missingTarget.ok).toBe(false);
  });
});
