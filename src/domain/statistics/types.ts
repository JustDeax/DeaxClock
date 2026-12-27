import type { DurationMs, TimestampMs } from '../shared';

export const SESSION_SOURCES = ['pomodoro', 'timer', 'stopwatch'] as const;
export type SessionSource = (typeof SESSION_SOURCES)[number];

export const SESSION_KINDS = [
  'timer',
  'pomodoro-work',
  'pomodoro-break',
  'stopwatch',
] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

export const STATISTICS_RANGES = ['day', 'week', 'month', 'all'] as const;
export type StatisticsRange = (typeof STATISTICS_RANGES)[number];

export interface ActivitySessionRecord {
  readonly id: string;
  readonly source: SessionSource;
  readonly kind: SessionKind;
  readonly startedAt: TimestampMs;
  readonly endedAt: TimestampMs;
  readonly durationMs: DurationMs;
  readonly label?: string;
  readonly tag?: string;
}

export interface SourceBreakdown {
  readonly source: SessionSource;
  readonly totalDurationMs: DurationMs;
  readonly sessionCount: number;
}

export interface TagBreakdown {
  readonly tag: string;
  readonly totalDurationMs: DurationMs;
  readonly sessionCount: number;
}

export interface StreakSummary {
  readonly currentStreakDays: number;
  readonly longestStreakDays: number;
  readonly activeToday: boolean;
  readonly lastActiveDateKey: string | null;
}

export interface HourlyBucket {
  readonly hour: number;
  readonly totalDurationMs: DurationMs;
  readonly sessionCount: number;
}

export interface DailyBucket {
  readonly dateKey: string;
  readonly dayOfWeek: number;
  readonly totalDurationMs: DurationMs;
  readonly focusDurationMs: DurationMs;
  readonly breakDurationMs: DurationMs;
  readonly sessionCount: number;
}

export interface StatisticsSummary {
  readonly range: StatisticsRange;
  readonly totalDurationMs: DurationMs;
  readonly focusDurationMs: DurationMs;
  readonly breakDurationMs: DurationMs;
  readonly sessionCount: number;
  readonly averageSessionDurationMs: DurationMs;
  readonly bySource: Readonly<Record<SessionSource, SourceBreakdown>>;
  readonly byTag: readonly TagBreakdown[];
  readonly streaks: StreakSummary;
  readonly hourlyDistribution: readonly HourlyBucket[];
  readonly dailyDistribution: readonly DailyBucket[];
  readonly peakHour: number | null;
}
