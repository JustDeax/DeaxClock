import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APP_SETTINGS,
  SCHEMA_VERSION,
  validateAppSettings,
  type ActivitySessionRecord,
} from '../../domain';
import {
  IndexedDbSessionRepository,
  LocalStorageAdapter,
  deriveAccentTokens,
  extractVibrantHexFromRgba,
} from '../index';

describe('infrastructure/LocalStorageAdapter', () => {
  it('runs schema migrations and falls back safely when localStorage throws QuotaExceededError', () => {
    const backing = new Map<string, string>();
    let throwQuota = false;

    const fakeDomStorage: Storage = {
      get length() {
        return backing.size;
      },
      clear() {
        backing.clear();
      },
      getItem(key: string) {
        return backing.get(key) ?? null;
      },
      key(index: number) {
        return [...backing.keys()][index] ?? null;
      },
      removeItem(key: string) {
        backing.delete(key);
      },
      setItem(key: string, value: string) {
        if (throwQuota) {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
        backing.set(key, value);
      },
    };

    const adapter = new LocalStorageAdapter(fakeDomStorage);

    // Seed legacy v0 object and migrate v0 -> v1
    backing.set(
      'deax-clock:settings:v1',
      JSON.stringify({ schemaVersion: 0, legacyDark: true }),
    );

    const migrated = adapter.readVersioned(
      'deax-clock:settings:v1',
      validateAppSettings,
      {
        0: (raw) => {
          const obj = raw as Record<string, unknown>;
          return {
            ...DEFAULT_APP_SETTINGS,
            schemaVersion: SCHEMA_VERSION,
            themeMode: obj['legacyDark'] === true ? 'dark' : 'light',
          };
        },
      },
    );

    expect(migrated.ok).toBe(true);
    if (migrated.ok) {
      expect(migrated.value?.themeMode).toBe('dark');
      expect(migrated.value?.schemaVersion).toBe(SCHEMA_VERSION);
    }

    // Quota error returns structured STORAGE_QUOTA_EXCEEDED while retaining in-memory copy
    throwQuota = true;
    const writeResult = adapter.setItem('k1', 'v1');
    expect(writeResult.ok).toBe(false);
    if (!writeResult.ok) {
      expect(writeResult.error.code).toBe('STORAGE_QUOTA_EXCEEDED');
    }
    const readBack = adapter.getItem('k1');
    expect(readBack.ok).toBe(true);
    if (readBack.ok) {
      expect(readBack.value).toBe('v1');
    }
  });
});

describe('infrastructure/IndexedDbSessionRepository fallback', () => {
  it('supports full CRUD and date-range queries seamlessly when IndexedDB is unavailable', async () => {
    const fallbackStorage = new LocalStorageAdapter(null);
    const repo = new IndexedDbSessionRepository({
      idbFactory: null,
      fallbackStorage,
    });

    expect(repo.isUsingFallback()).toBe(true);

    const s1: ActivitySessionRecord = {
      id: 's1',
      source: 'timer',
      kind: 'timer',
      startedAt: 1000,
      endedAt: 2000,
      durationMs: 1000,
    };
    const s2: ActivitySessionRecord = {
      id: 's2',
      source: 'pomodoro',
      kind: 'pomodoro-work',
      startedAt: 5000,
      endedAt: 8000,
      durationMs: 3000,
    };

    await repo.saveMany([s2, s1]);

    const all = await repo.getAll();
    expect(all.ok).toBe(true);
    if (all.ok) {
      expect(all.value.map((s) => s.id)).toEqual(['s1', 's2']);
    }

    const ranged = await repo.getByDateRange(3000, 9000);
    expect(ranged.ok).toBe(true);
    if (ranged.ok) {
      expect(ranged.value.map((s) => s.id)).toEqual(['s2']);
    }

    await repo.delete('s1');
    const afterDelete = await repo.getById('s1');
    expect(afterDelete.ok && afterDelete.value === null).toBe(true);
  });
});

describe('infrastructure/DomThemeApplier accent tokens', () => {
  it('derives accessible light, dark, and AMOLED M3 primary tokens from custom hex colors', () => {
    const lightTokens = deriveAccentTokens('#1E88E5', 'light');
    const darkTokens = deriveAccentTokens('#1E88E5', 'dark');
    const amoledTokens = deriveAccentTokens('#1E88E5', 'amoled');

    expect(lightTokens['--md-sys-color-primary']).toMatch(/^#[0-9A-F]{6}$/);
    expect(darkTokens['--md-sys-color-primary']).toMatch(/^#[0-9A-F]{6}$/);
    expect(amoledTokens['--md-sys-color-primary']).toMatch(/^#[0-9A-F]{6}$/);
    expect(amoledTokens['--md-sys-color-primary-container']).toMatch(
      /^#[0-9A-F]{6}$/,
    );
    expect(lightTokens['--md-sys-color-primary']).not.toBe(
      darkTokens['--md-sys-color-primary'],
    );
    expect(amoledTokens['--md-sys-color-primary-container']).not.toBe(
      darkTokens['--md-sys-color-primary-container'],
    );
  });

  it('extracts vibrant dominant accent color from RGBA pixels while ignoring near-white background', () => {
    // 3 white background pixels + 2 vibrant teal pixels (#009688 -> 0, 150, 136)
    const pixels = new Uint8ClampedArray([
      255, 255, 255, 255,
      254, 254, 254, 255,
      255, 255, 255, 255,
      0, 150, 136, 255,
      0, 150, 136, 255,
    ]);
    expect(extractVibrantHexFromRgba(pixels)).toBe('#009688');
    expect(extractVibrantHexFromRgba(new Uint8ClampedArray(0))).toBeNull();
  });
});
