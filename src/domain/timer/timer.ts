import {
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SCHEMA_VERSION,
  clampInteger,
  durationPartsToMs,
  err,
  isNonEmptyString,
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
import type { SavedTimer, TimerDurationInput, TimerStatus } from './types';

export const MAX_TIMER_HOURS = 99;
export const MAX_TIMER_MINUTES = 59;
export const MAX_TIMER_SECONDS = 59;
export const MAX_TIMER_DURATION_MS = durationPartsToMs({
  hours: MAX_TIMER_HOURS,
  minutes: MAX_TIMER_MINUTES,
  seconds: MAX_TIMER_SECONDS,
});
export const DEFAULT_TIMER_DURATION_MS = 15 * MS_PER_MINUTE;

export const DEFAULT_SAVED_TIMERS: readonly SavedTimer[] = [
  {
    id: 'default-quick-break',
    name: 'Quick Break',
    durationMs: 5 * MS_PER_MINUTE,
    createdAt: 0,
  },
  {
    id: 'default-focus-sprint',
    name: 'Focus Sprint',
    durationMs: 15 * MS_PER_MINUTE,
    createdAt: 0,
  },
  {
    id: 'default-deep-work',
    name: 'Deep Work',
    durationMs: 30 * MS_PER_MINUTE,
    createdAt: 0,
  },
];

const TIMER_STATUSES: readonly TimerStatus[] = [
  'idle',
  'running',
  'paused',
  'finished',
];

export interface TimerState {
  readonly schemaVersion: SchemaVersion;
  readonly status: TimerStatus;
  readonly configuredDurationMs: DurationMs;
  readonly startedAtMs: TimestampMs | null;
  readonly targetEndAtMs: TimestampMs | null;
  readonly remainingAtPauseMs: DurationMs;
  readonly completedAtMs: TimestampMs | null;
  readonly activeSavedTimerId: string | null;
  readonly activeLabel: string | null;
  readonly savedTimers: readonly SavedTimer[];
}

export interface TimerSnapshot {
  readonly remainingMs: DurationMs;
  readonly elapsedMs: DurationMs;
  readonly progress: number;
  readonly elapsedProgress: number;
  readonly displayParts: DurationParts;
  readonly isBlinking: boolean;
  readonly barrelsActive: boolean;
}

export interface TimerTransitionResult {
  readonly state: TimerState;
  readonly justFinished: boolean;
  readonly completedSession?: ActivitySessionRecord;
}

export type TimerAction =
  | { readonly type: 'SET_DURATION_PARTS'; readonly parts: TimerDurationInput }
  | { readonly type: 'SET_DURATION_MS'; readonly durationMs: DurationMs }
  | { readonly type: 'START' }
  | { readonly type: 'PAUSE' }
  | { readonly type: 'TOGGLE_START_PAUSE' }
  | { readonly type: 'RESET' }
  | { readonly type: 'TICK' }
  | {
      readonly type: 'ADD_SAVED_TIMER';
      readonly id: string;
      readonly name: string;
      readonly durationMs: DurationMs;
    }
  | {
      readonly type: 'SAVE_CURRENT_TIMER';
      readonly id: string;
      readonly name: string;
    }
  | {
      readonly type: 'RENAME_SAVED_TIMER';
      readonly id: string;
      readonly name: string;
    }
  | { readonly type: 'DELETE_SAVED_TIMER'; readonly id: string }
  | { readonly type: 'START_SAVED_TIMER'; readonly id: string }
  | { readonly type: 'REORDER_SAVED_TIMERS'; readonly orderedIds: readonly string[] };

export function clampTimerDurationMs(durationMs: DurationMs): DurationMs {
  return clampInteger(durationMs, 0, MAX_TIMER_DURATION_MS);
}

export function normalizeTimerDurationParts(
  parts: TimerDurationInput,
): TimerDurationInput {
  return {
    hours: clampInteger(parts.hours, 0, MAX_TIMER_HOURS),
    minutes: clampInteger(parts.minutes, 0, MAX_TIMER_MINUTES),
    seconds: clampInteger(parts.seconds, 0, MAX_TIMER_SECONDS),
  };
}

export function createInitialTimerState(
  initialDurationMs: DurationMs = DEFAULT_TIMER_DURATION_MS,
  savedTimers: readonly SavedTimer[] = DEFAULT_SAVED_TIMERS,
): TimerState {
  const safeDuration = clampTimerDurationMs(initialDurationMs);
  return {
    schemaVersion: SCHEMA_VERSION,
    status: 'idle',
    configuredDurationMs: safeDuration,
    startedAtMs: null,
    targetEndAtMs: null,
    remainingAtPauseMs: safeDuration,
    completedAtMs: null,
    activeSavedTimerId: null,
    activeLabel: null,
    savedTimers: [...savedTimers],
  };
}

export function getTimerRemainingMs(
  state: TimerState,
  nowMs: TimestampMs,
): DurationMs {
  switch (state.status) {
    case 'idle':
      return state.configuredDurationMs;
    case 'finished':
      return 0;
    case 'paused':
      return clampTimerDurationMs(state.remainingAtPauseMs);
    case 'running': {
      if (state.targetEndAtMs === null) {
        return clampTimerDurationMs(state.remainingAtPauseMs);
      }
      return Math.max(0, state.targetEndAtMs - nowMs);
    }
  }
}

export function getTimerSnapshot(
  state: TimerState,
  nowMs: TimestampMs,
): TimerSnapshot {
  const remainingMs = getTimerRemainingMs(state, nowMs);
  const totalMs = state.configuredDurationMs;
  const elapsedMs = Math.max(0, totalMs - remainingMs);
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const displayMs =
    state.status === 'running' && remainingMs > 0
      ? Math.ceil(remainingMs / MS_PER_SECOND) * MS_PER_SECOND
      : remainingMs;

  return {
    remainingMs,
    elapsedMs,
    progress,
    elapsedProgress: totalMs > 0 ? Math.max(0, Math.min(1, 1 - progress)) : 0,
    displayParts: splitDurationMs(displayMs),
    isBlinking: state.status === 'paused',
    barrelsActive: state.status !== 'running',
  };
}

function completeTimerAt(
  state: TimerState,
  endedAtMs: TimestampMs,
): TimerTransitionResult {
  const durationMs = state.configuredDurationMs;
  const startedAt =
    state.startedAtMs !== null
      ? Math.min(state.startedAtMs, endedAtMs)
      : Math.max(0, endedAtMs - durationMs);

  const completedSession: ActivitySessionRecord = {
    id: `timer-${endedAtMs}`,
    source: 'timer',
    kind: 'timer',
    startedAt,
    endedAt: endedAtMs,
    durationMs,
    ...(state.activeLabel !== null ? { label: state.activeLabel } : {}),
  };

  return {
    state: {
      ...state,
      status: 'finished',
      targetEndAtMs: null,
      remainingAtPauseMs: 0,
      completedAtMs: endedAtMs,
    },
    justFinished: true,
    completedSession,
  };
}

function startTimer(state: TimerState, nowMs: TimestampMs): TimerTransitionResult {
  if (state.status === 'running') {
    return syncRunningTimer(state, nowMs);
  }

  if (state.status === 'paused') {
    if (state.remainingAtPauseMs <= 0) {
      return completeTimerAt(state, nowMs);
    }
    return {
      state: {
        ...state,
        status: 'running',
        startedAtMs: state.startedAtMs ?? nowMs,
        targetEndAtMs: nowMs + state.remainingAtPauseMs,
        completedAtMs: null,
      },
      justFinished: false,
    };
  }

  if (state.configuredDurationMs <= 0) {
    return { state, justFinished: false };
  }

  return {
    state: {
      ...state,
      status: 'running',
      startedAtMs: nowMs,
      targetEndAtMs: nowMs + state.configuredDurationMs,
      remainingAtPauseMs: state.configuredDurationMs,
      completedAtMs: null,
    },
    justFinished: false,
  };
}

function pauseTimer(state: TimerState, nowMs: TimestampMs): TimerTransitionResult {
  if (state.status !== 'running') {
    return { state, justFinished: false };
  }

  if (state.targetEndAtMs !== null && nowMs >= state.targetEndAtMs) {
    return completeTimerAt(state, state.targetEndAtMs);
  }

  const remainingMs = getTimerRemainingMs(state, nowMs);
  return {
    state: {
      ...state,
      status: 'paused',
      targetEndAtMs: null,
      remainingAtPauseMs: remainingMs,
    },
    justFinished: false,
  };
}

function syncRunningTimer(
  state: TimerState,
  nowMs: TimestampMs,
): TimerTransitionResult {
  if (state.status !== 'running' || state.targetEndAtMs === null) {
    return { state, justFinished: false };
  }

  if (nowMs >= state.targetEndAtMs) {
    return completeTimerAt(state, state.targetEndAtMs);
  }

  return { state, justFinished: false };
}

export function reduceTimer(
  state: TimerState,
  action: TimerAction,
  nowMs: TimestampMs,
): TimerTransitionResult {
  switch (action.type) {
    case 'SET_DURATION_PARTS': {
      if (state.status === 'running') {
        return { state, justFinished: false };
      }
      const normalized = normalizeTimerDurationParts(action.parts);
      const durationMs = durationPartsToMs(normalized);
      return {
        state: {
          ...state,
          status: 'idle',
          configuredDurationMs: durationMs,
          startedAtMs: null,
          targetEndAtMs: null,
          remainingAtPauseMs: durationMs,
          completedAtMs: null,
          activeSavedTimerId: null,
          activeLabel: null,
        },
        justFinished: false,
      };
    }

    case 'SET_DURATION_MS': {
      if (state.status === 'running') {
        return { state, justFinished: false };
      }
      const durationMs = clampTimerDurationMs(action.durationMs);
      return {
        state: {
          ...state,
          status: 'idle',
          configuredDurationMs: durationMs,
          startedAtMs: null,
          targetEndAtMs: null,
          remainingAtPauseMs: durationMs,
          completedAtMs: null,
          activeSavedTimerId: null,
          activeLabel: null,
        },
        justFinished: false,
      };
    }

    case 'START':
      return startTimer(state, nowMs);

    case 'PAUSE':
      return pauseTimer(state, nowMs);

    case 'TOGGLE_START_PAUSE':
      return state.status === 'running'
        ? pauseTimer(state, nowMs)
        : startTimer(state, nowMs);

    case 'RESET':
      return {
        state: {
          ...state,
          status: 'idle',
          startedAtMs: null,
          targetEndAtMs: null,
          remainingAtPauseMs: state.configuredDurationMs,
          completedAtMs: null,
        },
        justFinished: false,
      };

    case 'TICK':
      return syncRunningTimer(state, nowMs);

    case 'ADD_SAVED_TIMER': {
      const durationMs = clampTimerDurationMs(action.durationMs);
      if (!isNonEmptyString(action.id) || durationMs <= 0) {
        return { state, justFinished: false };
      }
      const trimmedName = action.name.trim() || 'Timer';
      const nextSaved: SavedTimer = {
        id: action.id,
        name: trimmedName,
        durationMs,
        createdAt: nowMs,
      };
      return {
        state: {
          ...state,
          savedTimers: [...state.savedTimers, nextSaved],
        },
        justFinished: false,
      };
    }

    case 'SAVE_CURRENT_TIMER': {
      if (state.configuredDurationMs <= 0 || !isNonEmptyString(action.id)) {
        return { state, justFinished: false };
      }
      const trimmedName = action.name.trim() || 'Timer';
      const nextSaved: SavedTimer = {
        id: action.id,
        name: trimmedName,
        durationMs: state.configuredDurationMs,
        createdAt: nowMs,
      };
      return {
        state: {
          ...state,
          savedTimers: [...state.savedTimers, nextSaved],
        },
        justFinished: false,
      };
    }

    case 'RENAME_SAVED_TIMER': {
      const trimmedName = action.name.trim();
      if (trimmedName.length === 0) {
        return { state, justFinished: false };
      }
      let changed = false;
      const savedTimers = state.savedTimers.map((timer) => {
        if (timer.id !== action.id || timer.name === trimmedName) {
          return timer;
        }
        changed = true;
        return { ...timer, name: trimmedName };
      });
      if (!changed) {
        return { state, justFinished: false };
      }
      return {
        state: {
          ...state,
          savedTimers,
          activeLabel:
            state.activeSavedTimerId === action.id
              ? trimmedName
              : state.activeLabel,
        },
        justFinished: false,
      };
    }

    case 'DELETE_SAVED_TIMER': {
      const filtered = state.savedTimers.filter(
        (timer) => timer.id !== action.id,
      );
      if (filtered.length === state.savedTimers.length) {
        return { state, justFinished: false };
      }
      return {
        state: {
          ...state,
          savedTimers: filtered,
          activeSavedTimerId:
            state.activeSavedTimerId === action.id
              ? null
              : state.activeSavedTimerId,
        },
        justFinished: false,
      };
    }

    case 'START_SAVED_TIMER': {
      const found = state.savedTimers.find((timer) => timer.id === action.id);
      if (found === undefined || found.durationMs <= 0) {
        return { state, justFinished: false };
      }
      return {
        state: {
          ...state,
          status: 'running',
          configuredDurationMs: found.durationMs,
          startedAtMs: nowMs,
          targetEndAtMs: nowMs + found.durationMs,
          remainingAtPauseMs: found.durationMs,
          completedAtMs: null,
          activeSavedTimerId: found.id,
          activeLabel: found.name,
        },
        justFinished: false,
      };
    }

    case 'REORDER_SAVED_TIMERS': {
      const byId = new Map<string, SavedTimer>();
      for (const timer of state.savedTimers) {
        byId.set(timer.id, timer);
      }

      const reordered: SavedTimer[] = [];
      for (const id of action.orderedIds) {
        const found = byId.get(id);
        if (found !== undefined) {
          reordered.push(found);
          byId.delete(id);
        }
      }
      for (const remaining of byId.values()) {
        reordered.push(remaining);
      }

      const unchanged =
        reordered.length === state.savedTimers.length &&
        reordered.every((item, idx) => item.id === state.savedTimers[idx]?.id);
      if (unchanged) {
        return { state, justFinished: false };
      }

      return {
        state: {
          ...state,
          savedTimers: reordered,
        },
        justFinished: false,
      };
    }
  }
}

export function isTimerStatus(value: unknown): value is TimerStatus {
  return (
    typeof value === 'string' &&
    (TIMER_STATUSES as readonly string[]).includes(value)
  );
}

export function validateSavedTimer(
  raw: unknown,
): Result<SavedTimer, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_SAVED_TIMER',
      message: 'Saved timer must be an object.',
    });
  }

  const id = raw['id'];
  const name = raw['name'];
  const durationMs = raw['durationMs'];
  const createdAt = raw['createdAt'];

  if (!isNonEmptyString(id)) {
    return err({
      code: 'INVALID_SAVED_TIMER_ID',
      message: 'Saved timer id must be a non-empty string.',
      field: 'id',
    });
  }
  if (!isNonEmptyString(name)) {
    return err({
      code: 'INVALID_SAVED_TIMER_NAME',
      message: 'Saved timer name must be a non-empty string.',
      field: 'name',
    });
  }
  if (
    !isNonNegativeInteger(durationMs) ||
    durationMs <= 0 ||
    durationMs > MAX_TIMER_DURATION_MS
  ) {
    return err({
      code: 'INVALID_SAVED_TIMER_DURATION',
      message: 'Saved timer durationMs must be within valid timer bounds.',
      field: 'durationMs',
    });
  }
  if (!isNonNegativeInteger(createdAt)) {
    return err({
      code: 'INVALID_SAVED_TIMER_CREATED_AT',
      message: 'Saved timer createdAt must be a non-negative integer timestamp.',
      field: 'createdAt',
    });
  }

  return ok({
    id,
    name: name.trim(),
    durationMs,
    createdAt,
  });
}

export function validateTimerState(
  raw: unknown,
): Result<TimerState, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_TIMER_STATE',
      message: 'Timer state must be an object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported timer schemaVersion: ${String(raw['schemaVersion'])}`,
      field: 'schemaVersion',
    });
  }

  const status = raw['status'];
  const configuredDurationMs = raw['configuredDurationMs'];
  const startedAtMs = raw['startedAtMs'];
  const targetEndAtMs = raw['targetEndAtMs'];
  const remainingAtPauseMs = raw['remainingAtPauseMs'];
  const completedAtMs = raw['completedAtMs'];
  const activeSavedTimerId = raw['activeSavedTimerId'];
  const activeLabel = raw['activeLabel'];
  const rawSavedTimers = raw['savedTimers'];

  if (!isTimerStatus(status)) {
    return err({
      code: 'INVALID_TIMER_STATUS',
      message: `Invalid timer status: ${String(status)}`,
      field: 'status',
    });
  }
  if (
    !isNonNegativeInteger(configuredDurationMs) ||
    configuredDurationMs > MAX_TIMER_DURATION_MS
  ) {
    return err({
      code: 'INVALID_TIMER_DURATION',
      message: 'Timer configuredDurationMs is invalid.',
      field: 'configuredDurationMs',
    });
  }
  if (startedAtMs !== null && !isNonNegativeInteger(startedAtMs)) {
    return err({
      code: 'INVALID_TIMER_STARTED_AT',
      message: 'Timer startedAtMs must be null or a valid timestamp.',
      field: 'startedAtMs',
    });
  }
  if (targetEndAtMs !== null && !isNonNegativeInteger(targetEndAtMs)) {
    return err({
      code: 'INVALID_TIMER_TARGET_END',
      message: 'Timer targetEndAtMs must be null or a valid timestamp.',
      field: 'targetEndAtMs',
    });
  }
  if (status === 'running' && targetEndAtMs === null) {
    return err({
      code: 'MISSING_TIMER_TARGET_END',
      message: 'Running timer state must have a non-null targetEndAtMs.',
      field: 'targetEndAtMs',
    });
  }
  if (
    !isNonNegativeInteger(remainingAtPauseMs) ||
    remainingAtPauseMs > MAX_TIMER_DURATION_MS
  ) {
    return err({
      code: 'INVALID_TIMER_REMAINING',
      message: 'Timer remainingAtPauseMs is invalid.',
      field: 'remainingAtPauseMs',
    });
  }
  if (completedAtMs !== null && !isNonNegativeInteger(completedAtMs)) {
    return err({
      code: 'INVALID_TIMER_COMPLETED_AT',
      message: 'Timer completedAtMs must be null or a valid timestamp.',
      field: 'completedAtMs',
    });
  }
  if (activeSavedTimerId !== null && !isNonEmptyString(activeSavedTimerId)) {
    return err({
      code: 'INVALID_TIMER_SAVED_REF',
      message: 'Timer activeSavedTimerId must be null or a non-empty string.',
      field: 'activeSavedTimerId',
    });
  }
  if (activeLabel !== null && typeof activeLabel !== 'string') {
    return err({
      code: 'INVALID_TIMER_LABEL',
      message: 'Timer activeLabel must be null or a string.',
      field: 'activeLabel',
    });
  }
  if (!Array.isArray(rawSavedTimers)) {
    return err({
      code: 'INVALID_SAVED_TIMERS_LIST',
      message: 'Timer savedTimers must be an array.',
      field: 'savedTimers',
    });
  }

  const savedTimers: SavedTimer[] = [];
  for (let i = 0; i < rawSavedTimers.length; i += 1) {
    const validated = validateSavedTimer(rawSavedTimers[i]);
    if (!validated.ok) {
      return err({
        code: validated.error.code,
        message: validated.error.message,
        field: `savedTimers[${i}]`,
      });
    }
    savedTimers.push(validated.value);
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    status,
    configuredDurationMs,
    startedAtMs,
    targetEndAtMs,
    remainingAtPauseMs,
    completedAtMs,
    activeSavedTimerId,
    activeLabel,
    savedTimers,
  });
}
