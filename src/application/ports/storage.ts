import type {
  ActivitySessionRecord,
  Result,
  TimestampMs,
  ValidationError,
} from '../../domain';

export interface StorageError {
  readonly code:
    | 'STORAGE_UNAVAILABLE'
    | 'STORAGE_QUOTA_EXCEEDED'
    | 'STORAGE_READ_FAILED'
    | 'STORAGE_WRITE_FAILED'
    | 'STORAGE_PARSE_FAILED'
    | 'STORAGE_MIGRATION_FAILED';
  readonly message: string;
}

export interface KeyValueStoragePort {
  getItem(key: string): Result<string | null, StorageError>;
  setItem(key: string, value: string): Result<void, StorageError>;
  removeItem(key: string): Result<void, StorageError>;
}

export type SchemaMigrationFn = (previousData: unknown) => unknown;
export type SchemaMigrationMap = Readonly<Record<number, SchemaMigrationFn>>;

export interface VersionedStateStoragePort extends KeyValueStoragePort {
  readVersioned<T>(
    key: string,
    validate: (raw: unknown) => Result<T, ValidationError>,
    migrations?: SchemaMigrationMap,
  ): Result<T | null, StorageError>;
  writeVersioned<T>(key: string, value: T): Result<void, StorageError>;
}

export interface SessionRepository {
  save(record: ActivitySessionRecord): Promise<Result<void, StorageError>>;
  saveMany(
    records: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>>;
  getById(
    id: string,
  ): Promise<Result<ActivitySessionRecord | null, StorageError>>;
  getAll(): Promise<Result<readonly ActivitySessionRecord[], StorageError>>;
  getByDateRange(
    startMs: TimestampMs,
    endMs: TimestampMs,
  ): Promise<Result<readonly ActivitySessionRecord[], StorageError>>;
  replaceAll(
    records: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>>;
  delete(id: string): Promise<Result<void, StorageError>>;
  clear(): Promise<Result<void, StorageError>>;
}
