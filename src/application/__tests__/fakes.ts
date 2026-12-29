import {
  err,
  ok,
  parseJsonSafe,
  type ActivitySessionRecord,
  type AppLocale,
  type Result,
  type SoundPresetId,
  type TabId,
  type TimestampMs,
  type ValidationError,
} from '../../domain';
import type {
  AudioError,
  AudioPort,
  NavigationLocationPort,
  NotificationError,
  NotificationPayload,
  NotificationPermissionState,
  NotificationPort,
  PlaySoundOptions,
  SchedulerPort,
  SchemaMigrationMap,
  SessionRepository,
  StorageError,
  ThemeSurfacePort,
  ThemeSurfaceState,
  VersionedStateStoragePort,
} from '../ports';

export class InMemoryVersionedStorage implements VersionedStateStoragePort {
  public readonly map = new Map<string, string>();

  public constructor(initial: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(initial)) {
      this.map.set(key, value);
    }
  }

  public getItem(key: string): Result<string | null, StorageError> {
    return ok(this.map.get(key) ?? null);
  }

  public setItem(key: string, value: string): Result<void, StorageError> {
    this.map.set(key, value);
    return ok(undefined);
  }

  public removeItem(key: string): Result<void, StorageError> {
    this.map.delete(key);
    return ok(undefined);
  }

  public readVersioned<T>(
    key: string,
    validate: (raw: unknown) => Result<T, ValidationError>,
    _migrations?: SchemaMigrationMap,
  ): Result<T | null, StorageError> {
    const raw = this.map.get(key);
    if (raw === undefined) {
      return ok(null);
    }
    const parsed = parseJsonSafe(raw);
    if (!parsed.ok) {
      return err({
        code: 'STORAGE_PARSE_FAILED',
        message: parsed.error.message,
      });
    }
    const validated = validate(parsed.value);
    if (!validated.ok) {
      return err({
        code: 'STORAGE_PARSE_FAILED',
        message: validated.error.message,
      });
    }
    return ok(validated.value);
  }

  public writeVersioned<T>(key: string, value: T): Result<void, StorageError> {
    this.map.set(key, JSON.stringify(value));
    return ok(undefined);
  }
}

export class InMemorySessionRepository implements SessionRepository {
  private readonly records = new Map<string, ActivitySessionRecord>();
  public failNextWrite = false;

  public constructor(initial: readonly ActivitySessionRecord[] = []) {
    for (const record of initial) {
      this.records.set(record.id, record);
    }
  }

  public async save(
    record: ActivitySessionRecord,
  ): Promise<Result<void, StorageError>> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      return err({ code: 'STORAGE_WRITE_FAILED', message: 'Simulated failure' });
    }
    this.records.set(record.id, record);
    return ok(undefined);
  }

  public async saveMany(
    records: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>> {
    for (const record of records) {
      this.records.set(record.id, record);
    }
    return ok(undefined);
  }

  public async getById(
    id: string,
  ): Promise<Result<ActivitySessionRecord | null, StorageError>> {
    return ok(this.records.get(id) ?? null);
  }

  public async getAll(): Promise<
    Result<readonly ActivitySessionRecord[], StorageError>
  > {
    return ok(
      [...this.records.values()].sort((a, b) => a.endedAt - b.endedAt),
    );
  }

  public async getByDateRange(
    startMs: TimestampMs,
    endMs: TimestampMs,
  ): Promise<Result<readonly ActivitySessionRecord[], StorageError>> {
    return ok(
      [...this.records.values()]
        .filter((r) => r.endedAt >= startMs && r.endedAt <= endMs)
        .sort((a, b) => a.endedAt - b.endedAt),
    );
  }

  public async replaceAll(
    records: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      return err({ code: 'STORAGE_WRITE_FAILED', message: 'Simulated failure' });
    }
    this.records.clear();
    for (const record of records) {
      this.records.set(record.id, record);
    }
    return ok(undefined);
  }

  public async delete(id: string): Promise<Result<void, StorageError>> {
    this.records.delete(id);
    return ok(undefined);
  }

  public async clear(): Promise<Result<void, StorageError>> {
    this.records.clear();
    return ok(undefined);
  }
}

export class FakeScheduler implements SchedulerPort {
  private readonly intervals = new Set<{
    readonly intervalMs: number;
    readonly callback: () => void;
  }>();
  private readonly visibilityListeners = new Set<() => void>();

  public get activeIntervalCount(): number {
    return this.intervals.size;
  }

  public get activeIntervals(): readonly number[] {
    return [...this.intervals].map((entry) => entry.intervalMs);
  }

  public every(intervalMs: number, callback: () => void): () => void {
    const entry = { intervalMs, callback };
    this.intervals.add(entry);
    return () => {
      this.intervals.delete(entry);
    };
  }

  public onPageVisible(callback: () => void): () => void {
    this.visibilityListeners.add(callback);
    return () => {
      this.visibilityListeners.delete(callback);
    };
  }

  public triggerIntervals(): void {
    for (const entry of [...this.intervals]) {
      entry.callback();
    }
  }

  public emitPageVisible(): void {
    for (const listener of [...this.visibilityListeners]) {
      listener();
    }
  }
}

export class FakeAudioPort implements AudioPort {
  public unlockCount = 0;
  public stopCount = 0;
  public simulateAutoplayBlocked = false;
  public readonly played: Array<{
    readonly preset: SoundPresetId;
    readonly options?: PlaySoundOptions;
  }> = [];
  private playing = false;

  public async unlock(): Promise<Result<void, AudioError>> {
    this.unlockCount += 1;
    this.simulateAutoplayBlocked = false;
    return ok(undefined);
  }

  public playPreset(
    preset: SoundPresetId,
    options?: PlaySoundOptions,
  ): Result<void, AudioError> {
    if (this.simulateAutoplayBlocked) {
      return err({
        code: 'AUDIO_AUTOPLAY_BLOCKED',
        message: 'Autoplay blocked until user gesture.',
      });
    }
    this.playing = true;
    this.played.push({ preset, options });
    return ok(undefined);
  }

  public stop(): void {
    this.stopCount += 1;
    this.playing = false;
  }

  public isPlaying(): boolean {
    return this.playing;
  }
}

export class FakeNotificationPort implements NotificationPort {
  public permission: NotificationPermissionState = 'granted';
  public readonly sent: NotificationPayload[] = [];

  public getPermission(): NotificationPermissionState {
    return this.permission;
  }

  public async requestPermission(): Promise<NotificationPermissionState> {
    this.permission = 'granted';
    return this.permission;
  }

  public notify(
    payload: NotificationPayload,
  ): Result<void, NotificationError> {
    if (this.permission !== 'granted') {
      return err({
        code: 'NOTIFICATION_DENIED',
        message: 'Permission denied.',
      });
    }
    this.sent.push(payload);
    return ok(undefined);
  }
}

export class FakeNavigationPort implements NavigationLocationPort {
  public currentTab: TabId | null = null;
  private readonly listeners = new Set<(tab: TabId) => void>();

  public getCurrentTab(): TabId | null {
    return this.currentTab;
  }

  public setTab(tab: TabId): void {
    this.currentTab = tab;
  }

  public subscribe(listener: (tab: TabId) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export class FakeThemeSurfacePort implements ThemeSurfacePort {
  public readonly applied: ThemeSurfaceState[] = [];
  public systemDark = false;
  public systemLocale: AppLocale = 'en';

  public apply(state: ThemeSurfaceState): void {
    this.applied.push(state);
  }

  public getSystemPrefersDark(): boolean {
    return this.systemDark;
  }

  public getSystemLocale(): AppLocale {
    return this.systemLocale;
  }

  public subscribeSystemPrefersDark(
    _listener: (prefersDark: boolean) => void,
  ): () => void {
    return () => undefined;
  }
}
