import { err, ok, type Result } from '../../domain';
import type {
  IdentifiableRecord,
  StorageError,
  StructuredStorePort,
} from '../../application';

export const DEAX_CLOCK_DB_NAME = 'deax-clock-db' as const;
export const DEAX_CLOCK_DB_VERSION = 1 as const;

export const DEAX_CLOCK_STORE_NAMES = [
  'worldClocks',
  'savedTimers',
  'alarms',
  'sessions',
] as const;

export class IndexedDbAdapter implements StructuredStorePort {
  private readonly dbName: string;
  private readonly version: number;
  private readonly storeNames: readonly string[];
  private dbPromise: Promise<IDBDatabase> | null = null;

  public constructor(
    dbName: string = DEAX_CLOCK_DB_NAME,
    version: number = DEAX_CLOCK_DB_VERSION,
    storeNames: readonly string[] = DEAX_CLOCK_STORE_NAMES,
  ) {
    this.dbName = dbName;
    this.version = version;
    this.storeNames = storeNames;
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.dbPromise !== null) {
      return this.dbPromise;
    }

    if (typeof indexedDB === 'undefined') {
      return Promise.reject(
        new Error('IndexedDB is not available in this environment.'),
      );
    }

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onupgradeneeded = () => {
        const db = request.result;
        for (const storeName of this.storeNames) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error ?? new Error('Failed to open IndexedDB.'));
      };
    });

    return this.dbPromise;
  }

  public async get<T extends IdentifiableRecord>(
    storeName: string,
    id: string,
  ): Promise<Result<T | null, StorageError>> {
    try {
      const db = await this.openDatabase();
      const record = await new Promise<T | null>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const request = store.get(id);
        request.onsuccess = () => {
          const result: unknown = request.result;
          resolve(result === undefined ? null : (result as T));
        };
        request.onerror = () => {
          reject(request.error ?? new Error('IndexedDB get request failed.'));
        };
      });
      return ok(record);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_READ_FAILED',
        message:
          error instanceof Error ? error.message : 'IndexedDB get failed.',
      });
    }
  }

  public async getAll<T extends IdentifiableRecord>(
    storeName: string,
  ): Promise<Result<readonly T[], StorageError>> {
    try {
      const db = await this.openDatabase();
      const records = await new Promise<readonly T[]>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const request = store.getAll();
        request.onsuccess = () => {
          resolve(request.result as readonly T[]);
        };
        request.onerror = () => {
          reject(request.error ?? new Error('IndexedDB getAll request failed.'));
        };
      });
      return ok(records);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_READ_FAILED',
        message:
          error instanceof Error ? error.message : 'IndexedDB getAll failed.',
      });
    }
  }

  public async put<T extends IdentifiableRecord>(
    storeName: string,
    record: T,
  ): Promise<Result<void, StorageError>> {
    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const request = store.put(record);
        request.onsuccess = () => {
          resolve();
        };
        request.onerror = () => {
          reject(request.error ?? new Error('IndexedDB put request failed.'));
        };
      });
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_WRITE_FAILED',
        message:
          error instanceof Error ? error.message : 'IndexedDB put failed.',
      });
    }
  }

  public async delete(
    storeName: string,
    id: string,
  ): Promise<Result<void, StorageError>> {
    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const request = store.delete(id);
        request.onsuccess = () => {
          resolve();
        };
        request.onerror = () => {
          reject(request.error ?? new Error('IndexedDB delete request failed.'));
        };
      });
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_WRITE_FAILED',
        message:
          error instanceof Error ? error.message : 'IndexedDB delete failed.',
      });
    }
  }

  public async clear(storeName: string): Promise<Result<void, StorageError>> {
    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const request = store.clear();
        request.onsuccess = () => {
          resolve();
        };
        request.onerror = () => {
          reject(request.error ?? new Error('IndexedDB clear request failed.'));
        };
      });
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: 'STORAGE_WRITE_FAILED',
        message:
          error instanceof Error ? error.message : 'IndexedDB clear failed.',
      });
    }
  }
}
