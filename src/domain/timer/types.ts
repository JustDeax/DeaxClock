import type { DurationMs, TimestampMs } from '../shared';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface TimerDurationInput {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

export interface SavedTimer {
  readonly id: string;
  readonly name: string;
  readonly durationMs: DurationMs;
  readonly createdAt: TimestampMs;
}
