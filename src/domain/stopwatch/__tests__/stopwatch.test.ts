import { describe, expect, it } from 'vitest';
import { MS_PER_HOUR, MS_PER_MINUTE, MS_PER_SECOND } from '../../shared';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  createInitialStopwatchState,
  formatStopwatchTime,
  getStopwatchElapsedMs,
  getStopwatchSnapshot,
  reduceStopwatch,
  validateStopwatchState,
} from '../index';

describe('domain/stopwatch', () => {
  it('tracks elapsed time without drift across pause/resume, laps, and reload', () => {
    const clock = new FakeTimeProvider(1_700_500_000_000);
    let state = createInitialStopwatchState();

    // Start at t=0
    state = reduceStopwatch(state, { type: 'START' }, clock.now()).state;
    clock.advanceBy(12 * MS_PER_SECOND + 340);

    // Record Lap 1 at 00:12:34
    state = reduceStopwatch(state, { type: 'LAP' }, clock.now()).state;
    expect(state.laps).toEqual([
      { index: 1, totalElapsedMs: 12_340, deltaMs: 12_340 },
    ]);

    // Advance 8.16s -> total 20.50s -> pause
    clock.advanceBy(8_160);
    state = reduceStopwatch(state, { type: 'PAUSE' }, clock.now()).state;
    expect(state.status).toBe('paused');
    expect(getStopwatchElapsedMs(state, clock.now())).toBe(20_500);
    expect(getStopwatchSnapshot(state, clock.now()).isBlinking).toBe(true);

    // Wait 5 minutes while paused -> elapsed unchanged
    clock.advanceBy(5 * MS_PER_MINUTE);
    expect(getStopwatchElapsedMs(state, clock.now())).toBe(20_500);

    // Resume and simulate page reload 1 hour + 2 minutes later
    state = reduceStopwatch(state, { type: 'START' }, clock.now()).state;
    const persisted = JSON.stringify(state);

    clock.advanceBy(MS_PER_HOUR + 2 * MS_PER_MINUTE);
    const validated = validateStopwatchState(JSON.parse(persisted));
    expect(validated.ok).toBe(true);
    if (!validated.ok) {
      return;
    }

    const restoredSnap = getStopwatchSnapshot(validated.value, clock.now());
    const expectedTotal = 20_500 + MS_PER_HOUR + 2 * MS_PER_MINUTE;
    expect(restoredSnap.elapsedMs).toBe(expectedTotal);
    expect(restoredSnap.formatted.showsHours).toBe(true);
    expect(restoredSnap.formatted.text).toBe('01:02:20:50');
    expect(restoredSnap.currentLap).toEqual({
      index: 2,
      totalElapsedMs: expectedTotal,
      deltaMs: expectedTotal - 12_340,
    });

    // Reset emits completed stopwatch session
    const resetResult = reduceStopwatch(
      validated.value,
      { type: 'RESET' },
      clock.now(),
    );
    expect(resetResult.state.status).toBe('idle');
    expect(resetResult.completedSession?.source).toBe('stopwatch');
    expect(resetResult.completedSession?.durationMs).toBe(expectedTotal);
  });

  it('formats mm:ss:ms under 1 hour and hhhh:mm:ss:ms at or above 1 hour', () => {
    expect(formatStopwatchTime(65_430).text).toBe('01:05:43');
    expect(formatStopwatchTime(65_430).showsHours).toBe(false);

    const over100Hours = 123 * MS_PER_HOUR + 4 * MS_PER_MINUTE + 5 * MS_PER_SECOND + 90;
    expect(formatStopwatchTime(over100Hours).text).toBe('123:04:05:09');
    expect(formatStopwatchTime(over100Hours).showsHours).toBe(true);
  });

  it('rejects corrupt stopwatch laps during validation', () => {
    const invalid = validateStopwatchState({
      schemaVersion: 1,
      status: 'paused',
      sessionStartedAtMs: 1000,
      runningSinceMs: null,
      accumulatedMs: 5000,
      laps: [{ index: 1, totalElapsedMs: 1000, deltaMs: 2000 }],
    });
    expect(invalid.ok).toBe(false);
  });
});
