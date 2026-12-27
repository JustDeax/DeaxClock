import type { DurationMs } from '../shared';

export type PomodoroPhase = 'work' | 'short-break' | 'long-break';
export type PomodoroStatus = 'idle' | 'running' | 'paused';

export interface PomodoroConfig {
  readonly workDurationMs: DurationMs;
  readonly shortBreakDurationMs: DurationMs;
  readonly longBreakEnabled: boolean;
  readonly longBreakDurationMs: DurationMs;
  readonly longBreakInterval: number;
}
