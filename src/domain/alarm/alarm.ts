import {
  MS_PER_MINUTE,
  SCHEMA_VERSION,
  clampInteger,
  err,
  isNonEmptyString,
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
import { ALARM_STATUSES, type AlarmItem, type AlarmStatus } from './types';

export const MAX_ALARM_HOURS = 23;
export const MAX_ALARM_MINUTES = 59;
export const DEFAULT_SNOOZE_MINUTES = 10;

export interface AlarmState {
  readonly schemaVersion: SchemaVersion;
  readonly items: readonly AlarmItem[];
  readonly ringingAlarmId: string | null;
}

export interface AlarmCountdown {
  readonly triggerAtMs: TimestampMs;
  readonly remainingMs: DurationMs;
  readonly hours: number;
  readonly minutes: number;
  readonly formatted: string;
}

export interface AlarmTransitionResult {
  readonly state: AlarmState;
  readonly triggeredAlarms: readonly AlarmItem[];
}

export type AlarmAction =
  | {
      readonly type: 'ADD_ALARM';
      readonly id: string;
      readonly hours: number;
      readonly minutes: number;
      readonly label?: string;
      readonly status?: AlarmStatus;
    }
  | {
      readonly type: 'UPDATE_ALARM';
      readonly id: string;
      readonly hours?: number;
      readonly minutes?: number;
      readonly label?: string;
      readonly status?: AlarmStatus;
    }
  | { readonly type: 'DELETE_ALARM'; readonly id: string }
  | { readonly type: 'REORDER_ALARMS'; readonly orderedIds: readonly string[] }
  | {
      readonly type: 'SET_ALARM_STATUS';
      readonly id: string;
      readonly status: AlarmStatus;
    }
  | { readonly type: 'CYCLE_ALARM_STATUS'; readonly id: string }
  | { readonly type: 'CHECK_TRIGGERS' }
  | { readonly type: 'DISMISS_RINGING' }
  | { readonly type: 'SNOOZE_RINGING'; readonly snoozeMinutes?: number };

export function isAlarmStatus(value: unknown): value is AlarmStatus {
  return (
    typeof value === 'string' &&
    (ALARM_STATUSES as readonly string[]).includes(value)
  );
}

export function createInitialAlarmState(
  items: readonly AlarmItem[] = [],
): AlarmState {
  return {
    schemaVersion: SCHEMA_VERSION,
    items: [...items],
    ringingAlarmId: null,
  };
}

export function sortAlarms(items: readonly AlarmItem[]): readonly AlarmItem[] {
  return [...items].sort((a, b) => {
    const timeA = a.hours * 60 + a.minutes;
    const timeB = b.hours * 60 + b.minutes;
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    return a.id.localeCompare(b.id);
  });
}

export function formatAlarmTime(hours: number, minutes: number): string {
  const safeHours = clampInteger(hours, 0, MAX_ALARM_HOURS);
  const safeMinutes = clampInteger(minutes, 0, MAX_ALARM_MINUTES);
  return `${padTwoDigits(safeHours)}:${padTwoDigits(safeMinutes)}`;
}

/**
 * Computes the next strictly-future timestamp for a local HH:mm alarm relative to `nowMs`.
 * Correctly rolls across midnight, month-end, year-end, and DST transitions.
 */
export function computeNextAlarmTriggerMs(
  hours: number,
  minutes: number,
  nowMs: TimestampMs,
): TimestampMs {
  const safeHours = clampInteger(hours, 0, MAX_ALARM_HOURS);
  const safeMinutes = clampInteger(minutes, 0, MAX_ALARM_MINUTES);

  const nowDate = new Date(nowMs);
  const year = nowDate.getFullYear();
  const month = nowDate.getMonth();
  const day = nowDate.getDate();

  const todayCandidate = new Date(
    year,
    month,
    day,
    safeHours,
    safeMinutes,
    0,
    0,
  ).getTime();

  if (todayCandidate > nowMs) {
    return todayCandidate;
  }

  return new Date(
    year,
    month,
    day + 1,
    safeHours,
    safeMinutes,
    0,
    0,
  ).getTime();
}

export function getAlarmCountdown(
  alarm: AlarmItem,
  nowMs: TimestampMs,
): AlarmCountdown | null {
  if (alarm.status === 'off') {
    return null;
  }

  const triggerAtMs =
    alarm.nextTriggerAtMs ??
    computeNextAlarmTriggerMs(alarm.hours, alarm.minutes, nowMs);
  const remainingMs = Math.max(0, triggerAtMs - nowMs);
  const totalMinutes =
    remainingMs === 0 ? 0 : Math.ceil(remainingMs / MS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return {
    triggerAtMs,
    remainingMs,
    hours,
    minutes,
    formatted: `${padTwoDigits(hours)}:${padTwoDigits(minutes)}`,
  };
}

function nextCycledStatus(current: AlarmStatus): AlarmStatus {
  switch (current) {
    case 'off':
      return 'once';
    case 'once':
      return 'always';
    case 'always':
      return 'off';
  }
}

export function reduceAlarms(
  state: AlarmState,
  action: AlarmAction,
  nowMs: TimestampMs,
): AlarmTransitionResult {
  switch (action.type) {
    case 'ADD_ALARM': {
      if (!isNonEmptyString(action.id)) {
        return { state, triggeredAlarms: [] };
      }
      const hours = clampInteger(action.hours, 0, MAX_ALARM_HOURS);
      const minutes = clampInteger(action.minutes, 0, MAX_ALARM_MINUTES);
      const status: AlarmStatus = action.status ?? 'once';
      const nextTriggerAtMs =
        status === 'off'
          ? null
          : computeNextAlarmTriggerMs(hours, minutes, nowMs);

      const newAlarm: AlarmItem = {
        id: action.id,
        hours,
        minutes,
        label: (action.label ?? '').trim(),
        status,
        nextTriggerAtMs,
        lastTriggeredAtMs: null,
      };

      const withoutDuplicate = state.items.filter(
        (item) => item.id !== action.id,
      );
      return {
        state: {
          ...state,
          items: [...withoutDuplicate, newAlarm],
        },
        triggeredAlarms: [],
      };
    }

    case 'UPDATE_ALARM': {
      let found = false;
      const updated = state.items.map((alarm) => {
        if (alarm.id !== action.id) {
          return alarm;
        }
        found = true;
        const hours =
          action.hours !== undefined
            ? clampInteger(action.hours, 0, MAX_ALARM_HOURS)
            : alarm.hours;
        const minutes =
          action.minutes !== undefined
            ? clampInteger(action.minutes, 0, MAX_ALARM_MINUTES)
            : alarm.minutes;
        const status = action.status ?? alarm.status;
        const label =
          action.label !== undefined ? action.label.trim() : alarm.label;
        const nextTriggerAtMs =
          status === 'off'
            ? null
            : computeNextAlarmTriggerMs(hours, minutes, nowMs);

        return {
          ...alarm,
          hours,
          minutes,
          label,
          status,
          nextTriggerAtMs,
        };
      });

      if (!found) {
        return { state, triggeredAlarms: [] };
      }

      return {
        state: {
          ...state,
          items: updated,
        },
        triggeredAlarms: [],
      };
    }

    case 'DELETE_ALARM': {
      const filtered = state.items.filter((alarm) => alarm.id !== action.id);
      if (filtered.length === state.items.length) {
        return { state, triggeredAlarms: [] };
      }
      return {
        state: {
          ...state,
          items: filtered,
          ringingAlarmId:
            state.ringingAlarmId === action.id ? null : state.ringingAlarmId,
        },
        triggeredAlarms: [],
      };
    }

    case 'REORDER_ALARMS': {
      const byId = new Map<string, AlarmItem>();
      for (const alarm of state.items) {
        byId.set(alarm.id, alarm);
      }

      const reordered: AlarmItem[] = [];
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
        reordered.length === state.items.length &&
        reordered.every((item, idx) => item.id === state.items[idx]?.id);
      if (unchanged) {
        return { state, triggeredAlarms: [] };
      }

      return {
        state: {
          ...state,
          items: reordered,
        },
        triggeredAlarms: [],
      };
    }

    case 'SET_ALARM_STATUS': {
      let changed = false;
      const items = state.items.map((alarm) => {
        if (alarm.id !== action.id) {
          return alarm;
        }
        changed = true;
        const nextTriggerAtMs =
          action.status === 'off'
            ? null
            : computeNextAlarmTriggerMs(alarm.hours, alarm.minutes, nowMs);
        return {
          ...alarm,
          status: action.status,
          nextTriggerAtMs,
        };
      });
      if (!changed) {
        return { state, triggeredAlarms: [] };
      }
      return {
        state: {
          ...state,
          items,
          ringingAlarmId:
            action.status === 'off' && state.ringingAlarmId === action.id
              ? null
              : state.ringingAlarmId,
        },
        triggeredAlarms: [],
      };
    }

    case 'CYCLE_ALARM_STATUS': {
      const target = state.items.find((alarm) => alarm.id === action.id);
      if (target === undefined) {
        return { state, triggeredAlarms: [] };
      }
      return reduceAlarms(
        state,
        {
          type: 'SET_ALARM_STATUS',
          id: action.id,
          status: nextCycledStatus(target.status),
        },
        nowMs,
      );
    }

    case 'CHECK_TRIGGERS': {
      const triggeredAlarms: AlarmItem[] = [];
      let changed = false;

      const items = state.items.map((alarm) => {
        if (alarm.status === 'off') {
          return alarm;
        }

        const scheduledAt =
          alarm.nextTriggerAtMs ??
          computeNextAlarmTriggerMs(alarm.hours, alarm.minutes, nowMs);

        if (alarm.nextTriggerAtMs === null) {
          changed = true;
          return { ...alarm, nextTriggerAtMs: scheduledAt };
        }

        if (nowMs < scheduledAt) {
          return alarm;
        }

        changed = true;
        const nextStatus: AlarmStatus =
          alarm.status === 'once' ? 'off' : 'always';
        const nextTriggerAtMs =
          nextStatus === 'always'
            ? computeNextAlarmTriggerMs(alarm.hours, alarm.minutes, nowMs)
            : null;

        const updatedAlarm: AlarmItem = {
          ...alarm,
          status: nextStatus,
          nextTriggerAtMs,
          lastTriggeredAtMs: scheduledAt,
        };
        triggeredAlarms.push(updatedAlarm);
        return updatedAlarm;
      });

      if (!changed) {
        return { state, triggeredAlarms: [] };
      }

      const firstTriggered = triggeredAlarms[0];
      return {
        state: {
          ...state,
          items,
          ringingAlarmId:
            firstTriggered !== undefined
              ? firstTriggered.id
              : state.ringingAlarmId,
        },
        triggeredAlarms,
      };
    }

    case 'DISMISS_RINGING':
      return {
        state:
          state.ringingAlarmId === null
            ? state
            : { ...state, ringingAlarmId: null },
        triggeredAlarms: [],
      };

    case 'SNOOZE_RINGING': {
      if (state.ringingAlarmId === null) {
        return { state, triggeredAlarms: [] };
      }
      const snoozeMinutes = clampInteger(
        action.snoozeMinutes ?? DEFAULT_SNOOZE_MINUTES,
        1,
        60,
      );
      const snoozeTargetMs = nowMs + snoozeMinutes * MS_PER_MINUTE;
      const items = state.items.map((alarm) => {
        if (alarm.id !== state.ringingAlarmId) {
          return alarm;
        }
        return {
          ...alarm,
          status: alarm.status === 'off' ? ('once' as const) : alarm.status,
          nextTriggerAtMs: snoozeTargetMs,
        };
      });
      return {
        state: {
          ...state,
          items,
          ringingAlarmId: null,
        },
        triggeredAlarms: [],
      };
    }
  }
}

export function validateAlarmItem(
  raw: unknown,
): Result<AlarmItem, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_ALARM_ITEM',
      message: 'Alarm item must be an object.',
    });
  }

  const id = raw['id'];
  const hours = raw['hours'];
  const minutes = raw['minutes'];
  const label = raw['label'];
  const status = raw['status'];
  const nextTriggerAtMs = raw['nextTriggerAtMs'];
  const lastTriggeredAtMs = raw['lastTriggeredAtMs'];

  if (!isNonEmptyString(id)) {
    return err({
      code: 'INVALID_ALARM_ID',
      message: 'Alarm id must be a non-empty string.',
      field: 'id',
    });
  }
  if (!isNonNegativeInteger(hours) || hours > MAX_ALARM_HOURS) {
    return err({
      code: 'INVALID_ALARM_HOURS',
      message: 'Alarm hours must be an integer between 0 and 23.',
      field: 'hours',
    });
  }
  if (!isNonNegativeInteger(minutes) || minutes > MAX_ALARM_MINUTES) {
    return err({
      code: 'INVALID_ALARM_MINUTES',
      message: 'Alarm minutes must be an integer between 0 and 59.',
      field: 'minutes',
    });
  }
  if (typeof label !== 'string') {
    return err({
      code: 'INVALID_ALARM_LABEL',
      message: 'Alarm label must be a string.',
      field: 'label',
    });
  }
  if (!isAlarmStatus(status)) {
    return err({
      code: 'INVALID_ALARM_STATUS',
      message: `Invalid alarm status: ${String(status)}`,
      field: 'status',
    });
  }
  if (
    nextTriggerAtMs !== undefined &&
    nextTriggerAtMs !== null &&
    !isNonNegativeInteger(nextTriggerAtMs)
  ) {
    return err({
      code: 'INVALID_ALARM_NEXT_TRIGGER',
      message: 'Alarm nextTriggerAtMs must be null or a valid timestamp.',
      field: 'nextTriggerAtMs',
    });
  }
  if (
    lastTriggeredAtMs !== undefined &&
    lastTriggeredAtMs !== null &&
    !isNonNegativeInteger(lastTriggeredAtMs)
  ) {
    return err({
      code: 'INVALID_ALARM_LAST_TRIGGERED',
      message: 'Alarm lastTriggeredAtMs must be null or a valid timestamp.',
      field: 'lastTriggeredAtMs',
    });
  }

  return ok({
    id,
    hours,
    minutes,
    label: label.trim(),
    status,
    nextTriggerAtMs:
      status === 'off' ? null : (nextTriggerAtMs ?? null),
    lastTriggeredAtMs: lastTriggeredAtMs ?? null,
  });
}

export function validateAlarmState(
  raw: unknown,
): Result<AlarmState, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_ALARM_STATE',
      message: 'Alarm state must be an object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported alarm schemaVersion: ${String(raw['schemaVersion'])}`,
      field: 'schemaVersion',
    });
  }

  const rawItems = raw['items'];
  const ringingAlarmId = raw['ringingAlarmId'];

  if (!Array.isArray(rawItems)) {
    return err({
      code: 'INVALID_ALARM_ITEMS',
      message: 'Alarm items must be an array.',
      field: 'items',
    });
  }
  if (
    ringingAlarmId !== undefined &&
    ringingAlarmId !== null &&
    !isNonEmptyString(ringingAlarmId)
  ) {
    return err({
      code: 'INVALID_ALARM_RINGING_ID',
      message: 'Alarm ringingAlarmId must be null or a non-empty string.',
      field: 'ringingAlarmId',
    });
  }

  const items: AlarmItem[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const validated = validateAlarmItem(rawItems[i]);
    if (!validated.ok) {
      return err({
        code: validated.error.code,
        message: validated.error.message,
        field: `items[${i}]`,
      });
    }
    items.push(validated.value);
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    items,
    ringingAlarmId: ringingAlarmId ?? null,
  });
}
