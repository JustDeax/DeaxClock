import {
  SCHEMA_VERSION,
  err,
  isNonNegativeInteger,
  isPlainObject,
  ok,
  padTwoDigits,
  type DurationMs,
  type Result,
  type SchemaVersion,
  type TimestampMs,
  type ValidationError,
} from '../shared';
import type { ActivitySessionRecord } from '../statistics/types';
import type { StopwatchLap, StopwatchStatus } from './types';

const STOPWATCH_STATUSES: readonly StopwatchStatus[] = [
  'idle',
  'running',
  'paused',
];

export interface StopwatchState {
  readonly schemaVersion: SchemaVersion;
  readonly status: StopwatchStatus;
  readonly sessionStartedAtMs: TimestampMs | null;
  readonly runningSinceMs: TimestampMs | null;
  readonly accumulatedMs: DurationMs;
  readonly laps: readonly StopwatchLap[];
}

export interface StopwatchFormattedTime {
  readonly text: string;
  readonly showsHours: boolean;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly centiseconds: number;
}

export interface StopwatchSnapshot {
  readonly elapsedMs: DurationMs;
  readonly formatted: StopwatchFormattedTime;
  readonly currentLap: StopwatchLap | null;
  readonly isBlinking: boolean;
}

export interface StopwatchTransitionResult {
  readonly state: StopwatchState;
  readonly completedSession?: ActivitySessionRecord;
}

export type StopwatchAction =
  | { readonly type: 'START' }
  | { readonly type: 'PAUSE' }
  | { readonly type: 'TOGGLE_START_PAUSE' }
  | { readonly type: 'LAP' }
  | { readonly type: 'RESET' };

export function createInitialStopwatchState(): StopwatchState {
  return {
    schemaVersion: SCHEMA_VERSION,
    status: 'idle',
    sessionStartedAtMs: null,
    runningSinceMs: null,
    accumulatedMs: 0,
    laps: [],
  };
}

export function getStopwatchElapsedMs(
  state: StopwatchState,
  nowMs: TimestampMs,
): DurationMs {
  switch (state.status) {
    case 'idle':
      return 0;
    case 'paused':
      return Math.max(0, state.accumulatedMs);
    case 'running': {
      const runningDelta =
        state.runningSinceMs !== null
          ? Math.max(0, nowMs - state.runningSinceMs)
          : 0;
      return Math.max(0, state.accumulatedMs) + runningDelta;
    }
  }
}

export function formatStopwatchTime(
  durationMs: DurationMs,
): StopwatchFormattedTime {
  const safeMs = Math.max(0, Math.trunc(durationMs));
  const centiseconds = Math.floor((safeMs % 1_000) / 10);
  const totalSeconds = Math.floor(safeMs / 1_000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  const showsHours = hours > 0;

  const text = showsHours
    ? `${padTwoDigits(hours)}:${padTwoDigits(minutes)}:${padTwoDigits(seconds)}:${padTwoDigits(centiseconds)}`
    : `${padTwoDigits(minutes)}:${padTwoDigits(seconds)}:${padTwoDigits(centiseconds)}`;

  return {
    text,
    showsHours,
    hours,
    minutes,
    seconds,
    centiseconds,
  };
}

export function getStopwatchSnapshot(
  state: StopwatchState,
  nowMs: TimestampMs,
): StopwatchSnapshot {
  const elapsedMs = getStopwatchElapsedMs(state, nowMs);
  const lastLapTotal =
    state.laps.length > 0
      ? (state.laps[state.laps.length - 1]?.totalElapsedMs ?? 0)
      : 0;

  const currentLap: StopwatchLap | null =
    state.status === 'idle' && elapsedMs === 0
      ? null
      : {
          index: state.laps.length + 1,
          totalElapsedMs: elapsedMs,
          deltaMs: Math.max(0, elapsedMs - lastLapTotal),
        };

  return {
    elapsedMs,
    formatted: formatStopwatchTime(elapsedMs),
    currentLap,
    isBlinking: state.status === 'paused',
  };
}

function startStopwatch(
  state: StopwatchState,
  nowMs: TimestampMs,
): StopwatchTransitionResult {
  if (state.status === 'running') {
    return { state };
  }

  if (state.status === 'paused') {
    return {
      state: {
        ...state,
        status: 'running',
        sessionStartedAtMs: state.sessionStartedAtMs ?? nowMs,
        runningSinceMs: nowMs,
      },
    };
  }

  return {
    state: {
      ...state,
      status: 'running',
      sessionStartedAtMs: nowMs,
      runningSinceMs: nowMs,
      accumulatedMs: 0,
      laps: [],
    },
  };
}

function pauseStopwatch(
  state: StopwatchState,
  nowMs: TimestampMs,
): StopwatchTransitionResult {
  if (state.status !== 'running') {
    return { state };
  }

  const elapsedMs = getStopwatchElapsedMs(state, nowMs);
  return {
    state: {
      ...state,
      status: 'paused',
      runningSinceMs: null,
      accumulatedMs: elapsedMs,
    },
  };
}

export function reduceStopwatch(
  state: StopwatchState,
  action: StopwatchAction,
  nowMs: TimestampMs,
): StopwatchTransitionResult {
  switch (action.type) {
    case 'START':
      return startStopwatch(state, nowMs);

    case 'PAUSE':
      return pauseStopwatch(state, nowMs);

    case 'TOGGLE_START_PAUSE':
      return state.status === 'running'
        ? pauseStopwatch(state, nowMs)
        : startStopwatch(state, nowMs);

    case 'LAP': {
      if (state.status === 'idle') {
        return { state };
      }
      const elapsedMs = getStopwatchElapsedMs(state, nowMs);
      const lastLapTotal =
        state.laps.length > 0
          ? (state.laps[state.laps.length - 1]?.totalElapsedMs ?? 0)
          : 0;
      const deltaMs = Math.max(0, elapsedMs - lastLapTotal);
      if (state.status === 'paused' && deltaMs === 0) {
        return { state };
      }
      const nextLap: StopwatchLap = {
        index: state.laps.length + 1,
        totalElapsedMs: elapsedMs,
        deltaMs,
      };
      return {
        state: {
          ...state,
          laps: [...state.laps, nextLap],
        },
      };
    }

    case 'RESET': {
      const finalElapsedMs = getStopwatchElapsedMs(state, nowMs);
      const resetState = createInitialStopwatchState();
      if (finalElapsedMs > 0 && state.sessionStartedAtMs !== null) {
        const endedAt = Math.max(state.sessionStartedAtMs, nowMs);
        const completedSession: ActivitySessionRecord = {
          id: `stopwatch-${endedAt}`,
          source: 'stopwatch',
          kind: 'stopwatch',
          startedAt: state.sessionStartedAtMs,
          endedAt,
          durationMs: finalElapsedMs,
        };
        return { state: resetState, completedSession };
      }
      return { state: resetState };
    }
  }
}

export function isStopwatchStatus(value: unknown): value is StopwatchStatus {
  return (
    typeof value === 'string' &&
    (STOPWATCH_STATUSES as readonly string[]).includes(value)
  );
}

export function validateStopwatchLap(
  raw: unknown,
): Result<StopwatchLap, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_STOPWATCH_LAP',
      message: 'Stopwatch lap must be an object.',
    });
  }

  const index = raw['index'];
  const totalElapsedMs = raw['totalElapsedMs'];
  const deltaMs = raw['deltaMs'];

  if (!isNonNegativeInteger(index) || index < 1) {
    return err({
      code: 'INVALID_STOPWATCH_LAP_INDEX',
      message: 'Stopwatch lap index must be a positive integer.',
      field: 'index',
    });
  }
  if (!isNonNegativeInteger(totalElapsedMs)) {
    return err({
      code: 'INVALID_STOPWATCH_LAP_TOTAL',
      message: 'Stopwatch lap totalElapsedMs must be a non-negative integer.',
      field: 'totalElapsedMs',
    });
  }
  if (!isNonNegativeInteger(deltaMs) || deltaMs > totalElapsedMs) {
    return err({
      code: 'INVALID_STOPWATCH_LAP_DELTA',
      message: 'Stopwatch lap deltaMs must be between 0 and totalElapsedMs.',
      field: 'deltaMs',
    });
  }

  return ok({ index, totalElapsedMs, deltaMs });
}

export function validateStopwatchState(
  raw: unknown,
): Result<StopwatchState, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_STOPWATCH_STATE',
      message: 'Stopwatch state must be an object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported stopwatch schemaVersion: ${String(raw['schemaVersion'])}`,
      field: 'schemaVersion',
    });
  }

  const status = raw['status'];
  const sessionStartedAtMs = raw['sessionStartedAtMs'];
  const runningSinceMs = raw['runningSinceMs'];
  const accumulatedMs = raw['accumulatedMs'];
  const rawLaps = raw['laps'];

  if (!isStopwatchStatus(status)) {
    return err({
      code: 'INVALID_STOPWATCH_STATUS',
      message: `Invalid stopwatch status: ${String(status)}`,
      field: 'status',
    });
  }
  if (sessionStartedAtMs !== null && !isNonNegativeInteger(sessionStartedAtMs)) {
    return err({
      code: 'INVALID_STOPWATCH_STARTED_AT',
      message: 'Stopwatch sessionStartedAtMs must be null or a valid timestamp.',
      field: 'sessionStartedAtMs',
    });
  }
  if (runningSinceMs !== null && !isNonNegativeInteger(runningSinceMs)) {
    return err({
      code: 'INVALID_STOPWATCH_RUNNING_SINCE',
      message: 'Stopwatch runningSinceMs must be null or a valid timestamp.',
      field: 'runningSinceMs',
    });
  }
  if (status === 'running' && runningSinceMs === null) {
    return err({
      code: 'MISSING_STOPWATCH_RUNNING_SINCE',
      message: 'Running stopwatch state must include runningSinceMs.',
      field: 'runningSinceMs',
    });
  }
  if (!isNonNegativeInteger(accumulatedMs)) {
    return err({
      code: 'INVALID_STOPWATCH_ACCUMULATED',
      message: 'Stopwatch accumulatedMs must be a non-negative integer.',
      field: 'accumulatedMs',
    });
  }
  if (!Array.isArray(rawLaps)) {
    return err({
      code: 'INVALID_STOPWATCH_LAPS',
      message: 'Stopwatch laps must be an array.',
      field: 'laps',
    });
  }

  const laps: StopwatchLap[] = [];
  for (let i = 0; i < rawLaps.length; i += 1) {
    const lapResult = validateStopwatchLap(rawLaps[i]);
    if (!lapResult.ok) {
      return err({
        code: lapResult.error.code,
        message: lapResult.error.message,
        field: `laps[${i}]`,
      });
    }
    laps.push(lapResult.value);
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    status,
    sessionStartedAtMs,
    runningSinceMs,
    accumulatedMs,
    laps,
  });
}
