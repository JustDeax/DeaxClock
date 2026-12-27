import {
  SCHEMA_VERSION,
  err,
  isNonNegativeInteger,
  isPlainObject,
  ok,
  parseJsonSafe,
  type Result,
  type ValidationError,
} from '../../domain';
import {
  STORAGE_KEYS,
  type SchemaMigrationMap,
  type StorageError,
  type VersionedStateStoragePort,
} from '../../application';

export const APP_STORAGE_KEYS = STORAGE_KEYS;

function isQuotaExceededError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
  );
}

function resolveBrowserLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch (error: unknown) {
    console.warn('localStorage access is blocked; using in-memory fallback.', error);
    return null;
  }
}

export class LocalStorageAdapter implements VersionedStateStoragePort {
  private readonly storage: Storage | null;
  private readonly memoryFallback = new Map<string, string>();

  public constructor(storage?: Storage | null) {
    if (storage !== undefined) {
      this.storage = storage;
      return;
    }
    this.storage = resolveBrowserLocalStorage();
  }

  public getItem(key: string): Result<string | null, StorageError> {
    if (this.storage === null) {
      return ok(this.memoryFallback.get(key) ?? null);
    }

    try {
      const value = this.storage.getItem(key);
      if (value !== null) {
        return ok(value);
      }
      return ok(this.memoryFallback.get(key) ?? null);
    } catch (error: unknown) {
      const fallbackValue = this.memoryFallback.get(key) ?? null;
      if (fallbackValue !== null) {
        return ok(fallbackValue);
      }
      return err({
        code: 'STORAGE_READ_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to read item from localStorage.',
      });
    }
  }

  public setItem(key: string, value: string): Result<void, StorageError> {
    this.memoryFallback.set(key, value);

    if (this.storage === null) {
      return err({
        code: 'STORAGE_UNAVAILABLE',
        message: 'localStorage is unavailable; state cached in memory only.',
      });
    }

    try {
      this.storage.setItem(key, value);
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: isQuotaExceededError(error)
          ? 'STORAGE_QUOTA_EXCEEDED'
          : 'STORAGE_WRITE_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to write item to localStorage.',
      });
    }
  }

  public removeItem(key: string): Result<void, StorageError> {
    this.memoryFallback.delete(key);

    if (this.storage === null) {
      return ok(undefined);
    }

    try {
      this.storage.removeItem(key);
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_WRITE_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to remove item from localStorage.',
      });
    }
  }

  public readVersioned<T>(
    key: string,
    validate: (raw: unknown) => Result<T, ValidationError>,
    migrations?: SchemaMigrationMap,
  ): Result<T | null, StorageError> {
    const rawResult = this.getItem(key);
    if (!rawResult.ok) {
      return rawResult;
    }

    if (rawResult.value === null) {
      return ok(null);
    }

    const parsedResult = parseJsonSafe(rawResult.value);
    if (!parsedResult.ok) {
      return err({
        code: 'STORAGE_PARSE_FAILED',
        message: parsedResult.error.message,
      });
    }

    let candidate: unknown = parsedResult.value;
    let migrated = false;

    if (migrations !== undefined && isPlainObject(candidate)) {
      const rawVersion = candidate['schemaVersion'];
      let version = isNonNegativeInteger(rawVersion) ? rawVersion : 0;

      while (version < SCHEMA_VERSION) {
        const migrateStep = migrations[version];
        if (migrateStep === undefined) {
          break;
        }
        try {
          candidate = migrateStep(candidate);
          version += 1;
          migrated = true;
        } catch (migrationError: unknown) {
          return err({
            code: 'STORAGE_MIGRATION_FAILED',
            message:
              migrationError instanceof Error
                ? migrationError.message
                : `Failed migrating "${key}" from schema v${version}.`,
          });
        }
      }
    }

    const validated = validate(candidate);
    if (!validated.ok) {
      return err({
        code: 'STORAGE_PARSE_FAILED',
        message: validated.error.message,
      });
    }

    if (migrated) {
      void this.writeVersioned(key, validated.value);
    }

    return ok(validated.value);
  }

  public writeVersioned<T>(key: string, value: T): Result<void, StorageError> {
    try {
      const serialized = JSON.stringify(value);
      return this.setItem(key, serialized);
    } catch (serializeError: unknown) {
      return err({
        code: 'STORAGE_WRITE_FAILED',
        message:
          serializeError instanceof Error
            ? serializeError.message
            : `Failed to serialize state for "${key}".`,
      });
    }
  }
}
