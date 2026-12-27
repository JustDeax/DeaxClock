import {
  SCHEMA_VERSION,
  err,
  isNonNegativeInteger,
  isPlainObject,
  ok,
  parseJsonSafe,
  type Result,
  type SchemaVersion,
  type TimestampMs,
  type ValidationError,
} from '../shared';
import { validateAppSettings, type AppSettings } from '../settings';
import { validateAlarmItem, type AlarmItem } from '../alarm';
import {
  validateSavedTimer,
  validateTimerState,
  type SavedTimer,
  type TimerState,
} from '../timer';
import { validatePomodoroState, type PomodoroState } from '../pomodoro';
import { validateStopwatchState, type StopwatchState } from '../stopwatch';
import { validateWorldClockItem, type WorldClockItem } from '../world-clock';
import {
  validateActivitySessionRecord,
  type ActivitySessionRecord,
} from '../statistics';

export interface BackupActiveStates {
  readonly timer?: TimerState;
  readonly pomodoro?: PomodoroState;
  readonly stopwatch?: StopwatchState;
}

export interface BackupPayload {
  readonly schemaVersion: SchemaVersion;
  readonly exportedAt: TimestampMs;
  readonly settings: AppSettings;
  readonly worldClocks: readonly WorldClockItem[];
  readonly savedTimers: readonly SavedTimer[];
  readonly alarms: readonly AlarmItem[];
  readonly sessions: readonly ActivitySessionRecord[];
  readonly activeStates?: BackupActiveStates;
}

export interface CreateBackupInput {
  readonly settings: AppSettings;
  readonly worldClocks: readonly WorldClockItem[];
  readonly savedTimers: readonly SavedTimer[];
  readonly alarms: readonly AlarmItem[];
  readonly sessions: readonly ActivitySessionRecord[];
  readonly activeStates?: BackupActiveStates;
}

export function createBackupPayload(
  input: CreateBackupInput,
  nowMs: TimestampMs,
): BackupPayload {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Math.max(0, Math.trunc(nowMs)),
    settings: input.settings,
    worldClocks: [...input.worldClocks],
    savedTimers: [...input.savedTimers],
    alarms: [...input.alarms],
    sessions: [...input.sessions],
    ...(input.activeStates !== undefined
      ? { activeStates: input.activeStates }
      : {}),
  };
}

export function serializeBackupPayload(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

function validateArrayItems<T>(
  raw: unknown,
  fieldName: string,
  validateItem: (item: unknown) => Result<T, ValidationError>,
): Result<readonly T[], ValidationError> {
  if (!Array.isArray(raw)) {
    return err({
      code: 'INVALID_BACKUP_COLLECTION',
      message: `Backup field "${fieldName}" must be an array.`,
      field: fieldName,
    });
  }

  const validatedItems: T[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const result = validateItem(raw[i]);
    if (!result.ok) {
      return err({
        code: result.error.code,
        message: `Invalid item in ${fieldName}[${i}]: ${result.error.message}`,
        field:
          result.error.field !== undefined
            ? `${fieldName}[${i}].${result.error.field}`
            : `${fieldName}[${i}]`,
      });
    }
    validatedItems.push(result.value);
  }

  return ok(validatedItems);
}

function validateActiveStates(
  raw: unknown,
): Result<BackupActiveStates, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_BACKUP_ACTIVE_STATES',
      message: 'Backup activeStates must be an object when provided.',
      field: 'activeStates',
    });
  }

  let timer: TimerState | undefined;
  if (raw['timer'] !== undefined) {
    const timerResult = validateTimerState(raw['timer']);
    if (!timerResult.ok) {
      return err({
        code: timerResult.error.code,
        message: `Invalid active timer state: ${timerResult.error.message}`,
        field:
          timerResult.error.field !== undefined
            ? `activeStates.timer.${timerResult.error.field}`
            : 'activeStates.timer',
      });
    }
    timer = timerResult.value;
  }

  let pomodoro: PomodoroState | undefined;
  if (raw['pomodoro'] !== undefined) {
    const pomodoroResult = validatePomodoroState(raw['pomodoro']);
    if (!pomodoroResult.ok) {
      return err({
        code: pomodoroResult.error.code,
        message: `Invalid active pomodoro state: ${pomodoroResult.error.message}`,
        field:
          pomodoroResult.error.field !== undefined
            ? `activeStates.pomodoro.${pomodoroResult.error.field}`
            : 'activeStates.pomodoro',
      });
    }
    pomodoro = pomodoroResult.value;
  }

  let stopwatch: StopwatchState | undefined;
  if (raw['stopwatch'] !== undefined) {
    const stopwatchResult = validateStopwatchState(raw['stopwatch']);
    if (!stopwatchResult.ok) {
      return err({
        code: stopwatchResult.error.code,
        message: `Invalid active stopwatch state: ${stopwatchResult.error.message}`,
        field:
          stopwatchResult.error.field !== undefined
            ? `activeStates.stopwatch.${stopwatchResult.error.field}`
            : 'activeStates.stopwatch',
      });
    }
    stopwatch = stopwatchResult.value;
  }

  return ok({
    ...(timer !== undefined ? { timer } : {}),
    ...(pomodoro !== undefined ? { pomodoro } : {}),
    ...(stopwatch !== undefined ? { stopwatch } : {}),
  });
}

export function validateBackupPayload(
  raw: unknown,
): Result<BackupPayload, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_BACKUP_ROOT',
      message: 'Backup data must be a JSON object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_BACKUP_VERSION',
      message: `Expected backup schemaVersion ${SCHEMA_VERSION}, received ${String(raw['schemaVersion'])}.`,
      field: 'schemaVersion',
    });
  }

  const exportedAt = raw['exportedAt'];
  if (!isNonNegativeInteger(exportedAt)) {
    return err({
      code: 'INVALID_EXPORTED_AT',
      message: 'Backup exportedAt must be a valid non-negative integer timestamp.',
      field: 'exportedAt',
    });
  }

  const settingsResult = validateAppSettings(raw['settings']);
  if (!settingsResult.ok) {
    return err({
      code: settingsResult.error.code,
      message: `Invalid settings inside backup: ${settingsResult.error.message}`,
      field: 'settings',
    });
  }

  const worldClocksResult = validateArrayItems(
    raw['worldClocks'],
    'worldClocks',
    validateWorldClockItem,
  );
  if (!worldClocksResult.ok) {
    return worldClocksResult;
  }

  const savedTimersResult = validateArrayItems(
    raw['savedTimers'],
    'savedTimers',
    validateSavedTimer,
  );
  if (!savedTimersResult.ok) {
    return savedTimersResult;
  }

  const alarmsResult = validateArrayItems(
    raw['alarms'],
    'alarms',
    validateAlarmItem,
  );
  if (!alarmsResult.ok) {
    return alarmsResult;
  }

  const sessionsResult = validateArrayItems(
    raw['sessions'],
    'sessions',
    validateActivitySessionRecord,
  );
  if (!sessionsResult.ok) {
    return sessionsResult;
  }

  let activeStates: BackupActiveStates | undefined;
  if (raw['activeStates'] !== undefined) {
    const activeStatesResult = validateActiveStates(raw['activeStates']);
    if (!activeStatesResult.ok) {
      return activeStatesResult;
    }
    activeStates = activeStatesResult.value;
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    settings: settingsResult.value,
    worldClocks: worldClocksResult.value,
    savedTimers: savedTimersResult.value,
    alarms: alarmsResult.value,
    sessions: sessionsResult.value,
    ...(activeStates !== undefined ? { activeStates } : {}),
  });
}

export function parseAndValidateBackupJson(
  jsonText: string,
): Result<BackupPayload, ValidationError> {
  const parsed = parseJsonSafe(jsonText);
  if (!parsed.ok) {
    return parsed;
  }
  return validateBackupPayload(parsed.value);
}
