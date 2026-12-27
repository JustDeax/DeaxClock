import { describe, expect, it } from 'vitest';
import { MS_PER_MINUTE } from '../../shared';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  aggregateStatistics,
  calculateStreaks,
  validateActivitySessionRecord,
  type ActivitySessionRecord,
} from '../index';

function makeLocalSession(
  id: string,
  kind: ActivitySessionRecord['kind'],
  year: number,
  month: number,
  day: number,
  hour: number,
  durationMin: number,
  tag?: string,
): ActivitySessionRecord {
  const startedAt = new Date(year, month - 1, day, hour, 0, 0, 0).getTime();
  const durationMs = durationMin * MS_PER_MINUTE;
  const source =
    kind === 'timer'
      ? 'timer'
      : kind === 'stopwatch'
        ? 'stopwatch'
        : 'pomodoro';
  return {
    id,
    source,
    kind,
    startedAt,
    endedAt: startedAt + durationMs,
    durationMs,
    ...(tag !== undefined ? { tag } : {}),
  };
}

describe('domain/statistics', () => {
  it('aggregates day/week/month/all summaries, sources, tags, peak hour, and daily buckets', () => {
    // Reference "today": 2026-12-27 18:00 local time
    const clock = new FakeTimeProvider(new Date(2026, 11, 27, 18, 0, 0, 0).getTime());

    const sessions: ActivitySessionRecord[] = [
      // Today (Dec 27)
      makeLocalSession('s1', 'pomodoro-work', 2026, 12, 27, 9, 25, 'coding'),
      makeLocalSession('s2', 'pomodoro-break', 2026, 12, 27, 9, 5, 'short-break'),
      makeLocalSession('s3', 'timer', 2026, 12, 27, 14, 30, 'reading'),
      // Yesterday (Dec 26)
      makeLocalSession('s4', 'stopwatch', 2026, 12, 26, 14, 40, 'coding'),
      // 10 days ago (Dec 17 - inside month, outside week)
      makeLocalSession('s5', 'pomodoro-work', 2026, 12, 17, 10, 50, 'design'),
      // 45 days ago (Nov 12 - only inside all)
      makeLocalSession('s6', 'timer', 2026, 11, 12, 11, 60, 'coding'),
    ];

    const dayStats = aggregateStatistics(sessions, 'day', clock.now());
    expect(dayStats.sessionCount).toBe(3);
    expect(dayStats.focusDurationMs).toBe(55 * MS_PER_MINUTE);
    expect(dayStats.breakDurationMs).toBe(5 * MS_PER_MINUTE);
    expect(dayStats.totalDurationMs).toBe(60 * MS_PER_MINUTE);
    expect(dayStats.bySource.pomodoro.totalDurationMs).toBe(30 * MS_PER_MINUTE);
    expect(dayStats.bySource.timer.totalDurationMs).toBe(30 * MS_PER_MINUTE);
    expect(dayStats.bySource.stopwatch.sessionCount).toBe(0);
    expect(dayStats.hourlyDistribution).toHaveLength(24);
    expect(dayStats.dailyDistribution).toHaveLength(1);
    expect(dayStats.peakHour).toBe(9); // 25 + 5 = 30m at hour 9 (ties broken by earliest hour)

    const weekStats = aggregateStatistics(sessions, 'week', clock.now());
    expect(weekStats.sessionCount).toBe(4);
    expect(weekStats.dailyDistribution).toHaveLength(7);
    expect(weekStats.peakHour).toBe(14); // 30m + 40m = 70m at hour 14
    expect(weekStats.byTag[0]).toEqual({
      tag: 'coding',
      totalDurationMs: 65 * MS_PER_MINUTE,
      sessionCount: 2,
    });

    const monthStats = aggregateStatistics(sessions, 'month', clock.now());
    expect(monthStats.sessionCount).toBe(5);
    expect(monthStats.dailyDistribution).toHaveLength(30);

    const allStats = aggregateStatistics(sessions, 'all', clock.now());
    expect(allStats.sessionCount).toBe(6);
    expect(allStats.totalDurationMs).toBe(210 * MS_PER_MINUTE);
  });

  it('computes current and longest streaks accurately and excludes breaks by default', () => {
    const nowMs = new Date(2026, 11, 27, 15, 0, 0, 0).getTime();

    // Historical 4-day streak (Dec 10..13), gap, then active yesterday & day before (Dec 25..26), today only a break
    const sessions: ActivitySessionRecord[] = [
      makeLocalSession('h1', 'timer', 2026, 12, 10, 10, 15),
      makeLocalSession('h2', 'timer', 2026, 12, 11, 10, 15),
      makeLocalSession('h3', 'timer', 2026, 12, 12, 10, 15),
      makeLocalSession('h4', 'timer', 2026, 12, 13, 10, 15),
      makeLocalSession('c1', 'pomodoro-work', 2026, 12, 25, 10, 25),
      makeLocalSession('c2', 'pomodoro-work', 2026, 12, 26, 10, 25),
      makeLocalSession('b1', 'pomodoro-break', 2026, 12, 27, 10, 5),
    ];

    const streaks = calculateStreaks(sessions, nowMs);
    expect(streaks.longestStreakDays).toBe(4);
    expect(streaks.currentStreakDays).toBe(2); // alive via yesterday
    expect(streaks.activeToday).toBe(false);
    expect(streaks.lastActiveDateKey).toBe('2026-12-26');

    // Including breaks counts today as active -> current streak becomes 3
    const withBreaks = calculateStreaks(sessions, nowMs, { includeBreaks: true });
    expect(withBreaks.currentStreakDays).toBe(3);
    expect(withBreaks.activeToday).toBe(true);
  });

  it('validates session records strictly', () => {
    const valid = makeLocalSession('ok', 'pomodoro-work', 2026, 12, 27, 10, 25, 'focus');
    expect(validateActivitySessionRecord(valid).ok).toBe(true);

    // Mismatched source & kind
    expect(
      validateActivitySessionRecord({ ...valid, source: 'timer' }).ok,
    ).toBe(false);

    // endedAt before startedAt
    expect(
      validateActivitySessionRecord({ ...valid, endedAt: valid.startedAt - 1 }).ok,
    ).toBe(false);
  });
});
