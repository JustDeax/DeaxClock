import {
  ok,
  parseJsonSafe,
  validateActivitySessionRecord,
  type ActivitySessionRecord,
  type Result,
  type TimestampMs,
} from '../../domain';
import type {
  KeyValueStoragePort,
  SessionRepository,
  StorageError,
} from '../../application';
import { APP_STORAGE_KEYS } from './LocalStorageAdapter';

export const SESSIONS_DB_NAME = 'deax-clock-sessions-db' as const;
export const SESSIONS_DB_VERSION = 1 as const;
export const SESSIONS_STORE_NAME = 'sessions' as const;
export const SESSIONS_ENDED_AT_INDEX = 'by_endedAt' as const;
export const SESSIONS_STARTED_AT_INDEX = 'by_startedAt' as const;
export const SESSIONS_SOURCE_INDEX = 'by_source' as const;

export interface IndexedDbSessionRepositoryOptions {
  readonly dbName?: string;
  readonly fallbackStorage?: KeyValueStoragePort;
  readonly fallbackKey?: string;
  readonly idbFactory?: IDBFactory | null;
}

function sortSessionsByEndedAt(
  records: readonly ActivitySessionRecord[],
): readonly ActivitySessionRecord[] {
  return [...records].sort((a, b) => a.endedAt - b.endedAt);
}

export class IndexedDbSessionRepository implements SessionRepository {
  private readonly dbName: string;
  private readonly fallbackStorage: KeyValueStoragePort | null;
  private readonly fallbackKey: string;
  private readonly idbFactory: IDBFactory | null;

  private dbPromise: Promise<IDBDatabase> | null = null;
  private fallbackActive = false;
  private fallbackLoaded = false;
  private readonly fallbackRecords = new Map<string, ActivitySessionRecord>();

  public constructor(options: IndexedDbSessionRepositoryOptions = {}) {
    this.dbName = options.dbName ?? SESSIONS_DB_NAME;
    this.fallbackStorage = options.fallbackStorage ?? null;
    this.fallbackKey = options.fallbackKey ?? APP_STORAGE_KEYS.sessionsFallback;
    if (options.idbFactory !== undefined) {
      this.idbFactory = options.idbFactory;
    } else {
      this.idbFactory = typeof indexedDB !== 'undefined' ? indexedDB : null;
    }
    if (this.idbFactory === null) {
      this.fallbackActive = true;
    }
  }

  public isUsingFallback(): boolean {
    return this.fallbackActive;
  }

  private ensureFallbackLoaded(): void {
    if (this.fallbackLoaded) {
      return;
    }
    this.fallbackLoaded = true;
    if (this.fallbackStorage === null) {
      return;
    }

    const stored = this.fallbackStorage.getItem(this.fallbackKey);
    if (!stored.ok || stored.value === null) {
      return;
    }

    const parsed = parseJsonSafe(stored.value);
    if (!parsed.ok || !Array.isArray(parsed.value)) {
      return;
    }

    for (const rawItem of parsed.value) {
      const validated = validateActivitySessionRecord(rawItem);
      if (validated.ok) {
        this.fallbackRecords.set(validated.value.id, validated.value);
      }
    }
  }

  private persistFallback(): void {
    if (this.fallbackStorage === null) {
      return;
    }
    const serialized = JSON.stringify(
      sortSessionsByEndedAt([...this.fallbackRecords.values()]),
    );
    const writeResult = this.fallbackStorage.setItem(this.fallbackKey, serialized);
    if (!writeResult.ok) {
      console.warn(
        'Session fallback persistence warning:',
        writeResult.error.message,
      );
    }
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.fallbackActive || this.idbFactory === null) {
      return Promise.reject(new Error('IndexedDB is unavailable.'));
    }

    if (this.dbPromise !== null) {
      return this.dbPromise;
    }

    const factory = this.idbFactory;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      try {
        const request = factory.open(this.dbName, SESSIONS_DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          const store = db.objectStoreNames.contains(SESSIONS_STORE_NAME)
            ? request.transaction?.objectStore(SESSIONS_STORE_NAME)
            : db.createObjectStore(SESSIONS_STORE_NAME, { keyPath: 'id' });

          if (store !== undefined && store !== null) {
            if (!store.indexNames.contains(SESSIONS_ENDED_AT_INDEX)) {
              store.createIndex(SESSIONS_ENDED_AT_INDEX, 'endedAt', {
                unique: false,
              });
            }
            if (!store.indexNames.contains(SESSIONS_STARTED_AT_INDEX)) {
              store.createIndex(SESSIONS_STARTED_AT_INDEX, 'startedAt', {
                unique: false,
              });
            }
            if (!store.indexNames.contains(SESSIONS_SOURCE_INDEX)) {
              store.createIndex(SESSIONS_SOURCE_INDEX, 'source', {
                unique: false,
              });
            }
          }
        };

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = () => {
          this.dbPromise = null;
          this.fallbackActive = true;
          reject(request.error ?? new Error('Failed to open sessions IndexedDB.'));
        };
      } catch (openError: unknown) {
        this.dbPromise = null;
        this.fallbackActive = true;
        reject(
          openError instanceof Error
            ? openError
            : new Error('IndexedDB open threw an exception.'),
        );
      }
    });

    return this.dbPromise;
  }

  private activateFallback(reason: unknown): void {
    if (!this.fallbackActive) {
      console.warn(
        'IndexedDB unavailable; switching session repository to fallback storage.',
        reason,
      );
    }
    this.fallbackActive = true;
    this.dbPromise = null;
    this.ensureFallbackLoaded();
  }

  public async save(
    record: ActivitySessionRecord,
  ): Promise<Result<void, StorageError>> {
    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      this.fallbackRecords.set(record.id, record);
      this.persistFallback();
      return ok(undefined);
    }

    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SESSIONS_STORE_NAME);
        const request = store.put(record);
        request.onsuccess = () => resolve();
        request.onerror = () =>
          reject(request.error ?? new Error('IndexedDB save failed.'));
      });
      return ok(undefined);
    } catch (error: unknown) {
      this.activateFallback(error);
      this.fallbackRecords.set(record.id, record);
      this.persistFallback();
      return ok(undefined);
    }
  }

  public async saveMany(
    records: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>> {
    if (records.length === 0) {
      return ok(undefined);
    }

    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      for (const record of records) {
        this.fallbackRecords.set(record.id, record);
      }
      this.persistFallback();
      return ok(undefined);
    }

    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SESSIONS_STORE_NAME);
        for (const record of records) {
          store.put(record);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(tx.error ?? new Error('IndexedDB saveMany transaction failed.'));
      });
      return ok(undefined);
    } catch (error: unknown) {
      this.activateFallback(error);
      for (const record of records) {
        this.fallbackRecords.set(record.id, record);
      }
      this.persistFallback();
      return ok(undefined);
    }
  }

  public async getById(
    id: string,
  ): Promise<Result<ActivitySessionRecord | null, StorageError>> {
    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      return ok(this.fallbackRecords.get(id) ?? null);
    }

    try {
      const db = await this.openDatabase();
      const rawRecord = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE_NAME, 'readonly');
        const store = tx.objectStore(SESSIONS_STORE_NAME);
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
          reject(request.error ?? new Error('IndexedDB getById failed.'));
      });

      if (rawRecord === undefined) {
        return ok(null);
      }
      const validated = validateActivitySessionRecord(rawRecord);
      return validated.ok ? ok(validated.value) : ok(null);
    } catch (error: unknown) {
      this.activateFallback(error);
      return ok(this.fallbackRecords.get(id) ?? null);
    }
  }

  public async getAll(): Promise<
    Result<readonly ActivitySessionRecord[], StorageError>
  > {
    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      return ok(sortSessionsByEndedAt([...this.fallbackRecords.values()]));
    }

    try {
      const db = await this.openDatabase();
      const rawList = await new Promise<readonly unknown[]>(
        (resolve, reject) => {
          const tx = db.transaction(SESSIONS_STORE_NAME, 'readonly');
          const store = tx.objectStore(SESSIONS_STORE_NAME);
          const index = store.index(SESSIONS_ENDED_AT_INDEX);
          const request = index.getAll();
          request.onsuccess = () =>
            resolve(Array.isArray(request.result) ? request.result : []);
          request.onerror = () =>
            reject(request.error ?? new Error('IndexedDB getAll failed.'));
        },
      );

      const validRecords: ActivitySessionRecord[] = [];
      for (const rawItem of rawList) {
        const validated = validateActivitySessionRecord(rawItem);
        if (validated.ok) {
          validRecords.push(validated.value);
        }
      }
      return ok(sortSessionsByEndedAt(validRecords));
    } catch (error: unknown) {
      this.activateFallback(error);
      return ok(sortSessionsByEndedAt([...this.fallbackRecords.values()]));
    }
  }

  public async getByDateRange(
    startMs: TimestampMs,
    endMs: TimestampMs,
  ): Promise<Result<readonly ActivitySessionRecord[], StorageError>> {
    if (endMs < startMs) {
      return ok([]);
    }

    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      const matching = [...this.fallbackRecords.values()].filter(
        (record) => record.endedAt >= startMs && record.endedAt <= endMs,
      );
      return ok(sortSessionsByEndedAt(matching));
    }

    try {
      const db = await this.openDatabase();
      const range = IDBKeyRange.bound(startMs, endMs);
      const rawList = await new Promise<readonly unknown[]>(
        (resolve, reject) => {
          const tx = db.transaction(SESSIONS_STORE_NAME, 'readonly');
          const store = tx.objectStore(SESSIONS_STORE_NAME);
          const index = store.index(SESSIONS_ENDED_AT_INDEX);
          const request = index.getAll(range);
          request.onsuccess = () =>
            resolve(Array.isArray(request.result) ? request.result : []);
          request.onerror = () =>
            reject(
              request.error ?? new Error('IndexedDB getByDateRange failed.'),
            );
        },
      );

      const validRecords: ActivitySessionRecord[] = [];
      for (const rawItem of rawList) {
        const validated = validateActivitySessionRecord(rawItem);
        if (validated.ok) {
          validRecords.push(validated.value);
        }
      }
      return ok(sortSessionsByEndedAt(validRecords));
    } catch (error: unknown) {
      this.activateFallback(error);
      const matching = [...this.fallbackRecords.values()].filter(
        (record) => record.endedAt >= startMs && record.endedAt <= endMs,
      );
      return ok(sortSessionsByEndedAt(matching));
    }
  }

  public async replaceAll(
    records: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>> {
    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      this.fallbackRecords.clear();
      for (const record of records) {
        this.fallbackRecords.set(record.id, record);
      }
      this.persistFallback();
      return ok(undefined);
    }

    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SESSIONS_STORE_NAME);
        store.clear();
        for (const record of records) {
          store.put(record);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(
            tx.error ?? new Error('IndexedDB replaceAll transaction failed.'),
          );
      });
      return ok(undefined);
    } catch (error: unknown) {
      this.activateFallback(error);
      this.fallbackRecords.clear();
      for (const record of records) {
        this.fallbackRecords.set(record.id, record);
      }
      this.persistFallback();
      return ok(undefined);
    }
  }

  public async delete(id: string): Promise<Result<void, StorageError>> {
    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      this.fallbackRecords.delete(id);
      this.persistFallback();
      return ok(undefined);
    }

    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SESSIONS_STORE_NAME);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () =>
          reject(request.error ?? new Error('IndexedDB delete failed.'));
      });
      return ok(undefined);
    } catch (error: unknown) {
      this.activateFallback(error);
      this.fallbackRecords.delete(id);
      this.persistFallback();
      return ok(undefined);
    }
  }

  public async clear(): Promise<Result<void, StorageError>> {
    if (this.fallbackActive) {
      this.ensureFallbackLoaded();
      this.fallbackRecords.clear();
      this.persistFallback();
      return ok(undefined);
    }

    try {
      const db = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SESSIONS_STORE_NAME);
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = () =>
          reject(request.error ?? new Error('IndexedDB clear failed.'));
      });
      return ok(undefined);
    } catch (error: unknown) {
      this.activateFallback(error);
      this.fallbackRecords.clear();
      this.persistFallback();
      return ok(undefined);
    }
  }
}
