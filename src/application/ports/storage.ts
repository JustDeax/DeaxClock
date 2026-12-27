import type { Result } from '../../domain';

export interface StorageError {
  readonly code: 'STORAGE_UNAVAILABLE' | 'STORAGE_READ_FAILED' | 'STORAGE_WRITE_FAILED' | 'STORAGE_PARSE_FAILED';
  readonly message: string;
}

export interface KeyValueStoragePort {
  getItem(key: string): Result<string | null, StorageError>;
  setItem(key: string, value: string): Result<void, StorageError>;
  removeItem(key: string): Result<void, StorageError>;
}

export interface IdentifiableRecord {
  readonly id: string;
}

export interface StructuredStorePort {
  get<T extends IdentifiableRecord>(
    storeName: string,
    id: string,
  ): Promise<Result<T | null, StorageError>>;
  getAll<T extends IdentifiableRecord>(
    storeName: string,
  ): Promise<Result<readonly T[], StorageError>>;
  put<T extends IdentifiableRecord>(
    storeName: string,
    record: T,
  ): Promise<Result<void, StorageError>>;
  delete(storeName: string, id: string): Promise<Result<void, StorageError>>;
  clear(storeName: string): Promise<Result<void, StorageError>>;
}
