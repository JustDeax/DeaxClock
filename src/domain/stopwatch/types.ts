import type { DurationMs } from '../shared';

export type StopwatchStatus = 'idle' | 'running' | 'paused';

export interface StopwatchLap {
  readonly index: number;
  readonly totalElapsedMs: DurationMs;
  readonly deltaMs: DurationMs;
}
