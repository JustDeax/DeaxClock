import {
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SCHEMA_VERSION,
  clampInteger,
  durationPartsToMs,
  err,
  isNonNegativeInteger,
  isPlainObject,
  ok,
  splitDurationMs,
  type DurationMs,
  type DurationParts,
  type Result,
  type SchemaVersion,
  type TimestampMs,
  type ValidationError,
} from '../shared';
import type { ActivitySessionRecord } from '../statistics/types';
import type { PomodoroConfig, PomodoroPhase, PomodoroStatus } from './types';

export const MIN_POMODORO_DURATION_MS = MS_PER_MINUTE;
export const MAX_POMODORO_HOURS = 99;
export const MAX_POMODORO_MINUTES = 59;
export const MAX_POMODORO_DURATION_MS = durationPartsToMs({
  hours: MAX_POMODORO_HOURS,
  minutes: MAX_POMODORO_MINUTES,
  seconds: 0,
});
export const MIN_LONG_BREAK_INTERVAL = 2;
export const MAX_LONG_BREAK_INTERVAL = 12;

const POMODORO_PHASES: readonly PomodoroPhase[] = [
  'work',
  'short-break',
  'long-break',
];
const POMODORO_STATUSES: readonly PomodoroStatus[] = [
  'idle',
  'running',
  'paused',
];

export const DEFAULT_POMODORO_CONFIG: PomodoroConfig = {
  workDurationMs: 25 * MS_PER_MINUTE,
  shortBreakDurationMs: 5 * MS_PER_MINUTE,
  longBreakEnabled: true,
  longBreakDurationMs: 15 * MS_PER_MINUTE,
  longBreakInterval: 4,
};

export interface PomodoroState {
  readonly schemaVersion: SchemaVersion;
  readonly config: PomodoroConfig;
  readonly phase: PomodoroPhase;
  readonly status: PomodoroStatus;
  readonly phaseDurationMs: DurationMs;
  readonly phaseStartedAtMs: TimestampMs | null;
  readonly targetEndAtMs: TimestampMs | null;
  readonly remainingAtPauseMs: DurationMs;
  readonly workCyclesSinceLongBreak: number;
  readonly completedWorkCount: number;
  readonly completedShortBreakCount: number;
  readonly completedLongBreakCount: number;
  readonly totalWorkMs: DurationMs;
  readonly totalBreakMs: DurationMs;
}

export interface PomodoroSnapshot {
  readonly remainingMs: DurationMs;
  readonly elapsedMs: DurationMs;
  readonly progress: number;
  readonly elapsedProgress: number;
  readonly displayParts: DurationParts;
  readonly isBlinking: boolean;
  readonly barrelsActive: boolean;
  readonly currentPhaseCount: number;
  readonly totalSessionMs: DurationMs;
}

export interface PomodoroTransitionResult {
  readonly state: PomodoroState;
  readonly phaseCompleted: boolean;
  readonly completedPhase?: PomodoroPhase;
  readonly completedSession?: ActivitySessionRecord;
}

export type PomodoroAction =
  | { readonly type: 'UPDATE_CONFIG'; readonly patch: Partial<PomodoroConfig> }
  | { readonly type: 'START' }
  | { readonly type: 'PAUSE' }
  | { readonly type: 'TOGGLE_START_PAUSE' }
  | { readonly type: 'NEXT_PHASE' }
  | { readonly type: 'RESET_PHASE' }
  | { readonly type: 'RESET_ALL' }
  | { readonly type: 'TICK' };

export function normalizePomodoroConfig(
  input: Partial<PomodoroConfig>,
  base: PomodoroConfig = DEFAULT_POMODORO_CONFIG,
): PomodoroConfig {
  return {
    workDurationMs: clampInteger(
      input.workDurationMs ?? base.workDurationMs,
      MIN_POMODORO_DURATION_MS,
      MAX_POMODORO_DURATION_MS,
    ),
    shortBreakDurationMs: clampInteger(
      input.shortBreakDurationMs ?? base.shortBreakDurationMs,
      MIN_POMODORO_DURATION_MS,
      MAX_POMODORO_DURATION_MS,
    ),
    longBreakEnabled: input.longBreakEnabled ?? base.longBreakEnabled,
    longBreakDurationMs: clampInteger(
      input.longBreakDurationMs ?? base.longBreakDurationMs,
      MIN_POMODORO_DURATION_MS,
      MAX_POMODORO_DURATION_MS,
    ),
    longBreakInterval: clampInteger(
      input.longBreakInterval ?? base.longBreakInterval,
      MIN_LONG_BREAK_INTERVAL,
      MAX_LONG_BREAK_INTERVAL,
    ),
  };
}

export function getPhaseDurationMs(
  config: PomodoroConfig,
  phase: PomodoroPhase,
): DurationMs {
  switch (phase) {
    case 'work':
      return config.workDurationMs;
    case 'short-break':
      return config.shortBreakDurationMs;
    case 'long-break':
      return config.longBreakDurationMs;
  }
}

export function createInitialPomodoroState(
  config: PomodoroConfig = DEFAULT_POMODORO_CONFIG,
): PomodoroState {
  const normalized = normalizePomodoroConfig(config);
  return {
    schemaVersion: SCHEMA_VERSION,
    config: normalized,
    phase: 'work',
    status: 'idle',
    phaseDurationMs: normalized.workDurationMs,
    phaseStartedAtMs: null,
    targetEndAtMs: null,
    remainingAtPauseMs: normalized.workDurationMs,
    workCyclesSinceLongBreak: 0,
    completedWorkCount: 0,
    completedShortBreakCount: 0,
    completedLongBreakCount: 0,
    totalWorkMs: 0,
    totalBreakMs: 0,
  };
}

export function getPomodoroRemainingMs(
  state: PomodoroState,
  nowMs: TimestampMs,
): DurationMs {
  switch (state.status) {
    case 'idle':
      return state.phaseDurationMs;
    case 'paused':
      return Math.max(0, state.remainingAtPauseMs);
    case 'running': {
      if (state.targetEndAtMs === null) {
        return Math.max(0, state.remainingAtPauseMs);
      }
      return Math.max(0, state.targetEndAtMs - nowMs);
    }
  }
}

export function getPomodoroSnapshot(
  state: PomodoroState,
  nowMs: TimestampMs,
): PomodoroSnapshot {
  const remainingMs = getPomodoroRemainingMs(state, nowMs);
  const totalMs = state.phaseDurationMs;
  const elapsedMs = Math.max(0, totalMs - remainingMs);
  const progress =
    totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const displayMs =
    state.status === 'running' && remainingMs > 0
      ? Math.ceil(remainingMs / MS_PER_SECOND) * MS_PER_SECOND
      : remainingMs;

  let currentPhaseCount: number;
  switch (state.phase) {
    case 'work':
      currentPhaseCount = state.completedWorkCount;
      break;
    case 'short-break':
      currentPhaseCount = state.completedShortBreakCount;
      break;
    case 'long-break':
      currentPhaseCount = state.completedLongBreakCount;
      break;
  }

  return {
    remainingMs,
    elapsedMs,
    progress,
    elapsedProgress: totalMs > 0 ? Math.max(0, Math.min(1, 1 - progress)) : 0,
    displayParts: splitDurationMs(displayMs),
    isBlinking: state.status === 'paused',
    barrelsActive: state.status !== 'running',
    currentPhaseCount,
    totalSessionMs: state.totalWorkMs + state.totalBreakMs,
  };
}

function determineNextPhase(
  currentPhase: PomodoroPhase,
  config: PomodoroConfig,
  nextWorkCyclesSinceLongBreak: number,
): PomodoroPhase {
  if (currentPhase === 'work') {
    if (
      config.longBreakEnabled &&
      nextWorkCyclesSinceLongBreak >= config.longBreakInterval
    ) {
      return 'long-break';
    }
    return 'short-break';
  }
  return 'work';
}

function completeCurrentPhase(
  state: PomodoroState,
  endedAtMs: TimestampMs,
): PomodoroTransitionResult {
  const finishedPhase = state.phase;
  const durationMs = state.phaseDurationMs;
  const startedAt =
    state.phaseStartedAtMs !== null
      ? Math.min(state.phaseStartedAtMs, endedAtMs)
      : Math.max(0, endedAtMs - durationMs);

  const isWork = finishedPhase === 'work';
  const nextWorkCycles = isWork
    ? state.workCyclesSinceLongBreak + 1
    : finishedPhase === 'long-break'
      ? 0
      : state.workCyclesSinceLongBreak;

  const nextPhase = determineNextPhase(
    finishedPhase,
    state.config,
    nextWorkCycles,
  );
  const nextPhaseDurationMs = getPhaseDurationMs(state.config, nextPhase);

  const completedSession: ActivitySessionRecord = {
    id: `pomodoro-${finishedPhase}-${endedAtMs}`,
    source: 'pomodoro',
    kind: isWork ? 'pomodoro-work' : 'pomodoro-break',
    startedAt,
    endedAt: endedAtMs,
    durationMs,
    tag: finishedPhase,
  };

  return {
    state: {
      ...state,
      phase: nextPhase,
      status: 'idle',
      phaseDurationMs: nextPhaseDurationMs,
      phaseStartedAtMs: null,
      targetEndAtMs: null,
      remainingAtPauseMs: nextPhaseDurationMs,
      workCyclesSinceLongBreak: nextWorkCycles,
      completedWorkCount: state.completedWorkCount + (isWork ? 1 : 0),
      completedShortBreakCount:
        state.completedShortBreakCount + (finishedPhase === 'short-break' ? 1 : 0),
      completedLongBreakCount:
        state.completedLongBreakCount + (finishedPhase === 'long-break' ? 1 : 0),
      totalWorkMs: state.totalWorkMs + (isWork ? durationMs : 0),
      totalBreakMs: state.totalBreakMs + (isWork ? 0 : durationMs),
    },
    phaseCompleted: true,
    completedPhase: finishedPhase,
    completedSession,
  };
}

function startPomodoro(
  state: PomodoroState,
  nowMs: TimestampMs,
): PomodoroTransitionResult {
  if (state.status === 'running') {
    return syncPomodoro(state, nowMs);
  }

  if (state.status === 'paused') {
    if (state.remainingAtPauseMs <= 0) {
      return completeCurrentPhase(state, nowMs);
    }
    return {
      state: {
        ...state,
        status: 'running',
        phaseStartedAtMs: state.phaseStartedAtMs ?? nowMs,
        targetEndAtMs: nowMs + state.remainingAtPauseMs,
      },
      phaseCompleted: false,
    };
  }

  return {
    state: {
      ...state,
      status: 'running',
      phaseStartedAtMs: nowMs,
      targetEndAtMs: nowMs + state.phaseDurationMs,
      remainingAtPauseMs: state.phaseDurationMs,
    },
    phaseCompleted: false,
  };
}

function pausePomodoro(
  state: PomodoroState,
  nowMs: TimestampMs,
): PomodoroTransitionResult {
  if (state.status !== 'running') {
    return { state, phaseCompleted: false };
  }
  if (state.targetEndAtMs !== null && nowMs >= state.targetEndAtMs) {
    return completeCurrentPhase(state, state.targetEndAtMs);
  }
  const remainingMs = getPomodoroRemainingMs(state, nowMs);
  return {
    state: {
      ...state,
      status: 'paused',
      targetEndAtMs: null,
      remainingAtPauseMs: remainingMs,
    },
    phaseCompleted: false,
  };
}

function syncPomodoro(
  state: PomodoroState,
  nowMs: TimestampMs,
): PomodoroTransitionResult {
  if (state.status !== 'running' || state.targetEndAtMs === null) {
    return { state, phaseCompleted: false };
  }
  if (nowMs >= state.targetEndAtMs) {
    return completeCurrentPhase(state, state.targetEndAtMs);
  }
  return { state, phaseCompleted: false };
}

export function reducePomodoro(
  state: PomodoroState,
  action: PomodoroAction,
  nowMs: TimestampMs,
): PomodoroTransitionResult {
  switch (action.type) {
    case 'UPDATE_CONFIG': {
      const nextConfig = normalizePomodoroConfig(action.patch, state.config);
      if (state.status !== 'idle') {
        return {
          state: { ...state, config: nextConfig },
          phaseCompleted: false,
        };
      }
      const nextPhase: PomodoroPhase =
        !nextConfig.longBreakEnabled && state.phase === 'long-break'
          ? 'short-break'
          : state.phase;
      const nextDuration = getPhaseDurationMs(nextConfig, nextPhase);
      return {
        state: {
          ...state,
          config: nextConfig,
          phase: nextPhase,
          phaseDurationMs: nextDuration,
          remainingAtPauseMs: nextDuration,
        },
        phaseCompleted: false,
      };
    }

    case 'START':
      return startPomodoro(state, nowMs);

    case 'PAUSE':
      return pausePomodoro(state, nowMs);

    case 'TOGGLE_START_PAUSE':
      return state.status === 'running'
        ? pausePomodoro(state, nowMs)
        : startPomodoro(state, nowMs);

    case 'NEXT_PHASE': {
      const remainingMs = getPomodoroRemainingMs(state, nowMs);
      const elapsedMs =
        state.status === 'idle' ? 0 : Math.max(0, state.phaseDurationMs - remainingMs);
      const isWork = state.phase === 'work';
      const nextWorkCycles = isWork
        ? state.workCyclesSinceLongBreak + 1
        : state.phase === 'long-break'
          ? 0
          : state.workCyclesSinceLongBreak;

      const nextPhase = determineNextPhase(
        state.phase,
        state.config,
        nextWorkCycles,
      );
      const nextDurationMs = getPhaseDurationMs(state.config, nextPhase);

      return {
        state: {
          ...state,
          phase: nextPhase,
          status: 'idle',
          phaseDurationMs: nextDurationMs,
          phaseStartedAtMs: null,
          targetEndAtMs: null,
          remainingAtPauseMs: nextDurationMs,
          workCyclesSinceLongBreak: nextWorkCycles,
          totalWorkMs: state.totalWorkMs + (isWork ? elapsedMs : 0),
          totalBreakMs: state.totalBreakMs + (isWork ? 0 : elapsedMs),
        },
        phaseCompleted: false,
      };
    }

    case 'RESET_PHASE': {
      const resetDuration = getPhaseDurationMs(state.config, state.phase);
      return {
        state: {
          ...state,
          status: 'idle',
          phaseDurationMs: resetDuration,
          phaseStartedAtMs: null,
          targetEndAtMs: null,
          remainingAtPauseMs: resetDuration,
        },
        phaseCompleted: false,
      };
    }

    case 'RESET_ALL':
      return {
        state: createInitialPomodoroState(state.config),
        phaseCompleted: false,
      };

    case 'TICK':
      return syncPomodoro(state, nowMs);
  }
}

export function isPomodoroPhase(value: unknown): value is PomodoroPhase {
  return (
    typeof value === 'string' &&
    (POMODORO_PHASES as readonly string[]).includes(value)
  );
}

export function isPomodoroStatus(value: unknown): value is PomodoroStatus {
  return (
    typeof value === 'string' &&
    (POMODORO_STATUSES as readonly string[]).includes(value)
  );
}

export function validatePomodoroConfig(
  raw: unknown,
): Result<PomodoroConfig, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_POMODORO_CONFIG',
      message: 'Pomodoro config must be an object.',
    });
  }

  const workDurationMs = raw['workDurationMs'];
  const shortBreakDurationMs = raw['shortBreakDurationMs'];
  const longBreakEnabled = raw['longBreakEnabled'];
  const longBreakDurationMs = raw['longBreakDurationMs'];
  const longBreakInterval = raw['longBreakInterval'];

  if (
    !isNonNegativeInteger(workDurationMs) ||
    workDurationMs < MIN_POMODORO_DURATION_MS ||
    workDurationMs > MAX_POMODORO_DURATION_MS
  ) {
    return err({
      code: 'INVALID_POMODORO_WORK_DURATION',
      message: 'Pomodoro workDurationMs is out of bounds.',
      field: 'workDurationMs',
    });
  }
  if (
    !isNonNegativeInteger(shortBreakDurationMs) ||
    shortBreakDurationMs < MIN_POMODORO_DURATION_MS ||
    shortBreakDurationMs > MAX_POMODORO_DURATION_MS
  ) {
    return err({
      code: 'INVALID_POMODORO_BREAK_DURATION',
      message: 'Pomodoro shortBreakDurationMs is out of bounds.',
      field: 'shortBreakDurationMs',
    });
  }
  if (typeof longBreakEnabled !== 'boolean') {
    return err({
      code: 'INVALID_POMODORO_LONG_BREAK_FLAG',
      message: 'Pomodoro longBreakEnabled must be a boolean.',
      field: 'longBreakEnabled',
    });
  }
  if (
    !isNonNegativeInteger(longBreakDurationMs) ||
    longBreakDurationMs < MIN_POMODORO_DURATION_MS ||
    longBreakDurationMs > MAX_POMODORO_DURATION_MS
  ) {
    return err({
      code: 'INVALID_POMODORO_LONG_BREAK_DURATION',
      message: 'Pomodoro longBreakDurationMs is out of bounds.',
      field: 'longBreakDurationMs',
    });
  }
  if (
    !isNonNegativeInteger(longBreakInterval) ||
    longBreakInterval < MIN_LONG_BREAK_INTERVAL ||
    longBreakInterval > MAX_LONG_BREAK_INTERVAL
  ) {
    return err({
      code: 'INVALID_POMODORO_INTERVAL',
      message: 'Pomodoro longBreakInterval is out of bounds.',
      field: 'longBreakInterval',
    });
  }

  return ok({
    workDurationMs,
    shortBreakDurationMs,
    longBreakEnabled,
    longBreakDurationMs,
    longBreakInterval,
  });
}

export function validatePomodoroState(
  raw: unknown,
): Result<PomodoroState, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_POMODORO_STATE',
      message: 'Pomodoro state must be an object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported pomodoro schemaVersion: ${String(raw['schemaVersion'])}`,
      field: 'schemaVersion',
    });
  }

  const configResult = validatePomodoroConfig(raw['config']);
  if (!configResult.ok) {
    return err({
      code: configResult.error.code,
      message: configResult.error.message,
      field: `config.${configResult.error.field ?? ''}`,
    });
  }

  const phase = raw['phase'];
  const status = raw['status'];
  const phaseDurationMs = raw['phaseDurationMs'];
  const phaseStartedAtMs = raw['phaseStartedAtMs'];
  const targetEndAtMs = raw['targetEndAtMs'];
  const remainingAtPauseMs = raw['remainingAtPauseMs'];
  const workCyclesSinceLongBreak = raw['workCyclesSinceLongBreak'];
  const completedWorkCount = raw['completedWorkCount'];
  const completedShortBreakCount = raw['completedShortBreakCount'];
  const completedLongBreakCount = raw['completedLongBreakCount'];
  const totalWorkMs = raw['totalWorkMs'];
  const totalBreakMs = raw['totalBreakMs'];

  if (!isPomodoroPhase(phase)) {
    return err({
      code: 'INVALID_POMODORO_PHASE',
      message: `Invalid pomodoro phase: ${String(phase)}`,
      field: 'phase',
    });
  }
  if (!isPomodoroStatus(status)) {
    return err({
      code: 'INVALID_POMODORO_STATUS',
      message: `Invalid pomodoro status: ${String(status)}`,
      field: 'status',
    });
  }
  if (
    !isNonNegativeInteger(phaseDurationMs) ||
    phaseDurationMs < MIN_POMODORO_DURATION_MS
  ) {
    return err({
      code: 'INVALID_POMODORO_PHASE_DURATION',
      message: 'Pomodoro phaseDurationMs is invalid.',
      field: 'phaseDurationMs',
    });
  }
  if (phaseStartedAtMs !== null && !isNonNegativeInteger(phaseStartedAtMs)) {
    return err({
      code: 'INVALID_POMODORO_STARTED_AT',
      message: 'Pomodoro phaseStartedAtMs must be null or a valid timestamp.',
      field: 'phaseStartedAtMs',
    });
  }
  if (targetEndAtMs !== null && !isNonNegativeInteger(targetEndAtMs)) {
    return err({
      code: 'INVALID_POMODORO_TARGET_END',
      message: 'Pomodoro targetEndAtMs must be null or a valid timestamp.',
      field: 'targetEndAtMs',
    });
  }
  if (status === 'running' && targetEndAtMs === null) {
    return err({
      code: 'MISSING_POMODORO_TARGET_END',
      message: 'Running pomodoro state must include targetEndAtMs.',
      field: 'targetEndAtMs',
    });
  }
  if (
    !isNonNegativeInteger(remainingAtPauseMs) ||
    !isNonNegativeInteger(workCyclesSinceLongBreak) ||
    !isNonNegativeInteger(completedWorkCount) ||
    !isNonNegativeInteger(completedShortBreakCount) ||
    !isNonNegativeInteger(completedLongBreakCount) ||
    !isNonNegativeInteger(totalWorkMs) ||
    !isNonNegativeInteger(totalBreakMs)
  ) {
    return err({
      code: 'INVALID_POMODORO_COUNTERS',
      message: 'Pomodoro counters and totals must be non-negative integers.',
    });
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    config: configResult.value,
    phase,
    status,
    phaseDurationMs,
    phaseStartedAtMs,
    targetEndAtMs,
    remainingAtPauseMs,
    workCyclesSinceLongBreak,
    completedWorkCount,
    completedShortBreakCount,
    completedLongBreakCount,
    totalWorkMs,
    totalBreakMs,
  });
}
