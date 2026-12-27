import { err, ok, type Result } from '../../domain';
import type { KeyValueStoragePort, StorageError } from '../../application';

export class LocalStorageAdapter implements KeyValueStoragePort {
  private readonly storage: Storage | null;

  public constructor(storage?: Storage | null) {
    if (storage !== undefined) {
      this.storage = storage;
      return;
    }
    this.storage = typeof window !== 'undefined' ? window.localStorage : null;
  }

  public getItem(key: string): Result<string | null, StorageError> {
    if (this.storage === null) {
      return err({
        code: 'STORAGE_UNAVAILABLE',
        message: 'localStorage is not available in this environment.',
      });
    }

    try {
      return ok(this.storage.getItem(key));
    } catch (error: unknown) {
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
    if (this.storage === null) {
      return err({
        code: 'STORAGE_UNAVAILABLE',
        message: 'localStorage is not available in this environment.',
      });
    }

    try {
      this.storage.setItem(key, value);
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_WRITE_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to write item to localStorage.',
      });
    }
  }

  public removeItem(key: string): Result<void, StorageError> {
    if (this.storage === null) {
      return err({
        code: 'STORAGE_UNAVAILABLE',
        message: 'localStorage is not available in this environment.',
      });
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
}
