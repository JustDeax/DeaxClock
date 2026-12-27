import type { DurationMs, TimestampMs } from '../shared';

export type SessionKind = 'timer' | 'pomodoro-work' | 'pomodoro-break' | 'stopwatch';

export interface ActivitySessionRecord {
  readonly id: string;
  readonly kind: SessionKind;
  readonly startedAt: TimestampMs;
  readonly endedAt: TimestampMs;
  readonly durationMs: DurationMs;
}
