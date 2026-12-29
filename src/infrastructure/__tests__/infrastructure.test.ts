import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_APP_SETTINGS,
  SCHEMA_VERSION,
  validateAppSettings,
  type ActivitySessionRecord,
} from '../../domain';
import {
  IndexedDbSessionRepository,
  LocalStorageAdapter,
  WebAudioSoundAdapter,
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

interface FakeAudioParamCall {
  readonly method: 'setValueAtTime' | 'linearRampToValueAtTime' | 'exponentialRampToValueAtTime';
  readonly value: number;
  readonly time: number;
}

interface FakeGainNodeRecord {
  readonly calls: FakeAudioParamCall[];
  readonly connectedTo: unknown[];
  disconnected: boolean;
  readonly node: GainNode;
}

interface FakeOscillatorRecord {
  startedAt: number | null;
  stoppedAt: number | null;
  stopCalls: number;
  disconnected: boolean;
  readonly node: OscillatorNode;
}

function createFakeAudioContext(initialTime = 10): {
  readonly context: AudioContext;
  readonly gainNodes: FakeGainNodeRecord[];
  readonly oscillators: FakeOscillatorRecord[];
  advanceCurrentTime(seconds: number): void;
} {
  let currentTime = initialTime;
  const destination = { kind: 'destination' } as unknown as AudioDestinationNode;
  const gainNodes: FakeGainNodeRecord[] = [];
  const oscillators: FakeOscillatorRecord[] = [];

  const context = {
    get currentTime() {
      return currentTime;
    },
    state: 'running' as AudioContextState,
    destination,
    resume: vi.fn(async () => undefined),
    createGain(): GainNode {
      const calls: FakeAudioParamCall[] = [];
      const connectedTo: unknown[] = [];
      const record: FakeGainNodeRecord = {
        calls,
        connectedTo,
        disconnected: false,
        node: null as unknown as GainNode,
      };
      const node = {
        gain: {
          setValueAtTime(value: number, time: number) {
            calls.push({ method: 'setValueAtTime', value, time });
          },
          linearRampToValueAtTime(value: number, time: number) {
            calls.push({ method: 'linearRampToValueAtTime', value, time });
          },
          exponentialRampToValueAtTime(value: number, time: number) {
            calls.push({ method: 'exponentialRampToValueAtTime', value, time });
          },
        },
        connect(target: unknown) {
          connectedTo.push(target);
        },
        disconnect() {
          record.disconnected = true;
        },
      } as unknown as GainNode;
      (record as { node: GainNode }).node = node;
      gainNodes.push(record);
      return node;
    },
    createOscillator(): OscillatorNode {
      const record: FakeOscillatorRecord = {
        startedAt: null,
        stoppedAt: null,
        stopCalls: 0,
        disconnected: false,
        node: null as unknown as OscillatorNode,
      };
      const node = {
        type: 'sine' as OscillatorType,
        frequency: {
          setValueAtTime: vi.fn(),
        },
        onended: null as (() => void) | null,
        connect: vi.fn(),
        disconnect() {
          record.disconnected = true;
        },
        start(when?: number) {
          record.startedAt = when ?? currentTime;
        },
        stop(when?: number) {
          record.stopCalls += 1;
          if (when !== undefined) {
            record.stoppedAt = when;
          }
        },
      } as unknown as OscillatorNode;
      (record as { node: OscillatorNode }).node = node;
      oscillators.push(record);
      return node;
    },
  } as unknown as AudioContext;

  return {
    context,
    gainNodes,
    oscillators,
    advanceCurrentTime(seconds: number) {
      currentTime += seconds;
    },
  };
}

describe('infrastructure/WebAudioSoundAdapter', () => {
  it('loops motifs when loop=true, applies a smooth 20s masterGain ramp when gradual=true, and stops cleanly', () => {
    vi.useFakeTimers();
    try {
      const fake = createFakeAudioContext(10);
      const adapter = new WebAudioSoundAdapter(() => fake.context);

      // Play bell preset (3 notes, repeatIntervalMs = 2000) with looping + gradual ramp
      const res = adapter.playPreset('bell', {
        loop: true,
        graduallyIncrease: true,
      });
      expect(res.ok).toBe(true);
      expect(adapter.isPlaying()).toBe(true);

      // First created gain node is masterGain connected to destination
      const masterGain = fake.gainNodes[0];
      expect(masterGain).toBeDefined();
      expect(masterGain?.connectedTo).toEqual([fake.context.destination]);
      expect(masterGain?.calls).toEqual([
        { method: 'setValueAtTime', value: 0.06, time: 10 },
        { method: 'linearRampToValueAtTime', value: 1, time: 30 },
      ]);

      // First cycle schedules 3 oscillators routed through masterGain
      expect(fake.oscillators).toHaveLength(3);
      for (const noteGain of fake.gainNodes.slice(1)) {
        expect(noteGain.connectedTo).toEqual([masterGain?.node]);
      }

      // Advancing 2000ms schedules second motif cycle
      fake.advanceCurrentTime(2);
      vi.advanceTimersByTime(2000);
      expect(fake.oscillators).toHaveLength(6);

      // Advancing another 2000ms schedules third motif cycle
      fake.advanceCurrentTime(2);
      vi.advanceTimersByTime(2000);
      expect(fake.oscillators).toHaveLength(9);

      // stop() clears loop timer, disconnects masterGain, and stops oscillators
      adapter.stop();
      expect(adapter.isPlaying()).toBe(false);
      expect(masterGain?.disconnected).toBe(true);

      // Further timer advances must NOT schedule new oscillators
      fake.advanceCurrentTime(10);
      vi.advanceTimersByTime(10000);
      expect(fake.oscillators).toHaveLength(9);
    } finally {
      vi.useRealTimers();
    }
  });

  it('plays at immediate full gain (1.0) without linear ramp when graduallyIncrease=false', () => {
    vi.useFakeTimers();
    try {
      const fake = createFakeAudioContext(5);
      const adapter = new WebAudioSoundAdapter(() => fake.context);

      const res = adapter.playPreset('chime', {
        loop: false,
        graduallyIncrease: false,
      });
      expect(res.ok).toBe(true);
      expect(adapter.isPlaying()).toBe(true);

      const masterGain = fake.gainNodes[0];
      expect(masterGain?.calls).toEqual([
        { method: 'setValueAtTime', value: 1, time: 5 },
      ]);

      // Single-shot (loop: false): advancing timers does not repeat motif (chime has 4 notes)
      expect(fake.oscillators).toHaveLength(4);
      vi.advanceTimersByTime(10000);
      expect(fake.oscillators).toHaveLength(4);

      adapter.stop();
      expect(adapter.isPlaying()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
