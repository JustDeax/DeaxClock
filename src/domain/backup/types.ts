import {
  SCHEMA_VERSION,
  err,
  ok,
  type Result,
  type SchemaVersion,
  type TimestampMs,
  type ValidationError,
} from '../shared';
import { validateAppSettings, type AppSettings } from '../settings';
import type { AlarmItem } from '../alarm';
import type { SavedTimer } from '../timer';
import type { WorldClockItem } from '../world-clock';
import type { ActivitySessionRecord } from '../statistics';

export interface BackupPayload {
  readonly schemaVersion: SchemaVersion;
  readonly exportedAt: TimestampMs;
  readonly settings: AppSettings;
  readonly worldClocks: readonly WorldClockItem[];
  readonly savedTimers: readonly SavedTimer[];
  readonly alarms: readonly AlarmItem[];
  readonly sessions: readonly ActivitySessionRecord[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateBackupPayload(
  raw: unknown,
): Result<BackupPayload, ValidationError> {
  if (!isRecord(raw)) {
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
  if (typeof exportedAt !== 'number' || !Number.isFinite(exportedAt) || exportedAt < 0) {
    return err({
      code: 'INVALID_EXPORTED_AT',
      message: 'Backup exportedAt must be a valid non-negative timestamp.',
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

  const worldClocks = raw['worldClocks'];
  const savedTimers = raw['savedTimers'];
  const alarms = raw['alarms'];
  const sessions = raw['sessions'];

  if (
    !Array.isArray(worldClocks) ||
    !Array.isArray(savedTimers) ||
    !Array.isArray(alarms) ||
    !Array.isArray(sessions)
  ) {
    return err({
      code: 'INVALID_BACKUP_COLLECTIONS',
      message: 'Backup collections (worldClocks, savedTimers, alarms, sessions) must be arrays.',
    });
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    settings: settingsResult.value,
    worldClocks: worldClocks as readonly WorldClockItem[],
    savedTimers: savedTimers as readonly SavedTimer[],
    alarms: alarms as readonly AlarmItem[],
    sessions: sessions as readonly ActivitySessionRecord[],
  });
}
