import { describe, expect, it } from 'vitest';
import { err, ok, type AppLocale, type Result, type TabId } from '../../domain';
import { FakeTimeProvider } from '../../domain/shared/__tests__/fake-time-provider';
import {
  SETTINGS_STORAGE_KEY,
  createAppShellController,
  type KeyValueStoragePort,
  type NavigationLocationPort,
  type StorageError,
  type ThemeSurfacePort,
  type ThemeSurfaceState,
} from '../index';

function createMemoryStorage(
  initial: Record<string, string> = {},
): KeyValueStoragePort & { readonly data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem(key: string): Result<string | null, StorageError> {
      return ok(data.get(key) ?? null);
    },
    setItem(key: string, value: string): Result<void, StorageError> {
      data.set(key, value);
      return ok(undefined);
    },
    removeItem(key: string): Result<void, StorageError> {
      data.delete(key);
      return ok(undefined);
    },
  };
}

function createFakeNavigation(initialTab: TabId | null = null): NavigationLocationPort & {
  emitHashTab(tab: TabId): void;
  current: TabId | null;
} {
  const listeners = new Set<(tab: TabId) => void>();
  let current: TabId | null = initialTab;

  return {
    get current() {
      return current;
    },
    set current(value: TabId | null) {
      current = value;
    },
    getCurrentTab(): TabId | null {
      return current;
    },
    setTab(tab: TabId): void {
      current = tab;
    },
    subscribe(listener: (tab: TabId) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emitHashTab(tab: TabId): void {
      current = tab;
      for (const listener of listeners) {
        listener(tab);
      }
    },
  };
}

function createFakeThemeSurface(
  initialDark = false,
  initialLocale: AppLocale = 'en',
): ThemeSurfacePort & {
  readonly appliedHistory: ThemeSurfaceState[];
  emitSystemDark(prefersDark: boolean): void;
} {
  let prefersDark = initialDark;
  const listeners = new Set<(dark: boolean) => void>();
  const appliedHistory: ThemeSurfaceState[] = [];

  return {
    appliedHistory,
    apply(state: ThemeSurfaceState): void {
      appliedHistory.push(state);
    },
    getSystemPrefersDark(): boolean {
      return prefersDark;
    },
    getSystemLocale(): AppLocale {
      return initialLocale;
    },
    subscribeSystemPrefersDark(
      listener: (dark: boolean) => void,
    ): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emitSystemDark(nextDark: boolean): void {
      prefersDark = nextDark;
      for (const listener of listeners) {
        listener(nextDark);
      }
    },
  };
}

describe('application/AppShellController', () => {
  it('initializes from persisted settings, syncs theme surface, and respects hash tab', () => {
    const storage = createMemoryStorage({
      [SETTINGS_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 1,
        themeMode: 'dark',
        paletteId: 'rose',
        startPage: 'alarm',
        navPosition: 'right',
        animationsEnabled: false,
      }),
    });
    const navigation = createFakeNavigation('pomodoro');
    const themeSurface = createFakeThemeSurface(false);

    const controller = createAppShellController({
      storage,
      navigation,
      themeSurface,
    });

    const snapshot = controller.getSnapshot();
    expect(snapshot.activeTab).toBe('pomodoro');
    expect(snapshot.resolvedTheme).toBe('dark');
    expect(snapshot.settings.paletteId).toBe('rose');
    expect(snapshot.settings.navPosition).toBe('right');
    expect(snapshot.settings.animationsEnabled).toBe(false);
    expect(themeSurface.appliedHistory[0]).toEqual({
      resolvedTheme: 'dark',
      paletteId: 'rose',
      customAccentHex: null,
      animationsEnabled: false,
      locale: 'en',
    });

    controller.dispose();
  });

  it('notifies external store subscribers on tab, panel, and theme updates', () => {
    const storage = createMemoryStorage();
    const navigation = createFakeNavigation(null);
    const themeSurface = createFakeThemeSurface(false);

    const controller = createAppShellController({
      storage,
      navigation,
      themeSurface,
    });

    let notifications = 0;
    const unsubscribe = controller.subscribe(() => {
      notifications += 1;
    });

    controller.setActiveTab('stopwatch');
    expect(controller.getSnapshot().activeTab).toBe('stopwatch');
    expect(navigation.current).toBe('stopwatch');

    controller.togglePanel('statistics');
    expect(controller.getSnapshot().activePanel).toBe('statistics');
    controller.togglePanel('statistics');
    expect(controller.getSnapshot().activePanel).toBeNull();

    controller.setPaletteId('teal');
    expect(controller.getSnapshot().settings.paletteId).toBe('teal');
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain('"paletteId":"teal"');

    // React to system theme changes while in system mode
    themeSurface.emitSystemDark(true);
    expect(controller.getSnapshot().resolvedTheme).toBe('dark');

    // Explicit light mode ignores OS dark mode switches
    controller.setThemeMode('light');
    themeSurface.emitSystemDark(false);
    themeSurface.emitSystemDark(true);
    expect(controller.getSnapshot().resolvedTheme).toBe('light');

    expect(notifications).toBeGreaterThanOrEqual(5);

    unsubscribe();
    controller.dispose();
  });

  it('recovers gracefully when stored JSON is corrupted or storage fails', () => {
    const failingStorage: KeyValueStoragePort = {
      getItem: () =>
        err({ code: 'STORAGE_READ_FAILED', message: 'Quota or security error' }),
      setItem: () =>
        err({ code: 'STORAGE_WRITE_FAILED', message: 'Write denied' }),
      removeItem: () => ok(undefined),
    };

    const controller = createAppShellController({
      storage: failingStorage,
      navigation: createFakeNavigation(null),
      themeSurface: createFakeThemeSurface(false),
    });

    expect(controller.getSnapshot().activeTab).toBe('world-clock');
    expect(controller.getSnapshot().lastStorageError).toBe(
      'Quota or security error',
    );

    controller.setPaletteId('amber');
    expect(controller.getSnapshot().lastStorageError).toBe('Write denied');
    controller.dispose();
  });

  it('initializes locale from system language on first launch and persists manual setLocale switches', () => {
    const storage = createMemoryStorage();
    const navigation = createFakeNavigation(null);
    const themeSurface = createFakeThemeSurface(false, 'ru');

    const controller = createAppShellController({
      storage,
      navigation,
      themeSurface,
    });

    expect(controller.getSnapshot().settings.locale).toBe('ru');
    expect(themeSurface.appliedHistory[0]?.locale).toBe('ru');

    controller.setLocale('en');
    expect(controller.getSnapshot().settings.locale).toBe('en');
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain('"locale":"en"');
    expect(
      themeSurface.appliedHistory[themeSurface.appliedHistory.length - 1]?.locale,
    ).toBe('en');

    // AMOLED theme mode resolves to 'amoled' and ignores OS light/dark changes
    controller.setThemeMode('amoled');
    themeSurface.emitSystemDark(true);
    themeSurface.emitSystemDark(false);
    expect(controller.getSnapshot().settings.themeMode).toBe('amoled');
    expect(controller.getSnapshot().resolvedTheme).toBe('amoled');
    expect(
      themeSurface.appliedHistory[themeSurface.appliedHistory.length - 1]
        ?.resolvedTheme,
    ).toBe('amoled');
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain(
      '"themeMode":"amoled"',
    );

    // Snowfall toggle defaults to false and persists cleanly
    expect(controller.getSnapshot().settings.snowfallEnabled).toBe(false);
    controller.setSnowfallEnabled(true);
    expect(controller.getSnapshot().settings.snowfallEnabled).toBe(true);
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain(
      '"snowfallEnabled":true',
    );

    controller.dispose();
  });

  it('enables snowfall by default during winter season (15 Dec - 15 Jan), preserves explicit user opt-out, and resets seasonally', () => {
    const dec29Ms = Date.UTC(2026, 11, 29, 12, 0, 0);
    const jul15Ms = Date.UTC(2026, 6, 15, 12, 0, 0);
    const storage = createMemoryStorage();
    const navigation = createFakeNavigation(null);
    const themeSurface = createFakeThemeSurface(false, 'en');
    const timeProvider = new FakeTimeProvider(dec29Ms, 'UTC');

    // First launch on Dec 29 -> snowfallEnabled defaults to true
    const winterController = createAppShellController({
      storage,
      navigation,
      themeSurface,
      timeProvider,
    });
    expect(winterController.getSnapshot().settings.snowfallEnabled).toBe(true);

    // User explicitly turns snowfall off -> persisted
    winterController.setSnowfallEnabled(false);
    expect(winterController.getSnapshot().settings.snowfallEnabled).toBe(false);
    winterController.dispose();

    // Re-initializing in December preserves explicit false choice
    const reloadedWinter = createAppShellController({
      storage,
      navigation,
      themeSurface,
      timeProvider,
    });
    expect(reloadedWinter.getSnapshot().settings.snowfallEnabled).toBe(false);

    // resetSettings() in December restores seasonal default (true)
    reloadedWinter.resetSettings();
    expect(reloadedWinter.getSnapshot().settings.snowfallEnabled).toBe(true);

    // resetSettings() in July restores off-season default (false)
    timeProvider.setNow(jul15Ms);
    reloadedWinter.resetSettings();
    expect(reloadedWinter.getSnapshot().settings.snowfallEnabled).toBe(false);

    reloadedWinter.dispose();
  });

  it('toggles and persists showWorldClockSeconds and resets it back to true on resetSettings()', () => {
    const storage = createMemoryStorage();
    const navigation = createFakeNavigation(null);
    const themeSurface = createFakeThemeSurface(false, 'en');

    const controller = createAppShellController({
      storage,
      navigation,
      themeSurface,
    });

    expect(controller.getSnapshot().settings.showWorldClockSeconds).toBe(true);

    controller.setShowWorldClockSeconds(false);
    expect(controller.getSnapshot().settings.showWorldClockSeconds).toBe(false);
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain(
      '"showWorldClockSeconds":false',
    );
    controller.dispose();

    // Reloading from storage preserves explicit false value
    const reloaded = createAppShellController({
      storage,
      navigation,
      themeSurface,
    });
    expect(reloaded.getSnapshot().settings.showWorldClockSeconds).toBe(false);

    reloaded.setShowWorldClockSeconds(true);
    expect(reloaded.getSnapshot().settings.showWorldClockSeconds).toBe(true);
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain(
      '"showWorldClockSeconds":true',
    );

    reloaded.setShowWorldClockSeconds(false);
    expect(reloaded.getSnapshot().settings.showWorldClockSeconds).toBe(false);

    // resetSettings() restores default true
    reloaded.resetSettings();
    expect(reloaded.getSnapshot().settings.showWorldClockSeconds).toBe(true);
    expect(storage.data.get(SETTINGS_STORAGE_KEY)).toContain(
      '"showWorldClockSeconds":true',
    );

    reloaded.dispose();
  });

  it('only invokes themeSurface.apply() when surface-affecting settings actually change', () => {
    const storage = createMemoryStorage();
    const navigation = createFakeNavigation(null);
    const themeSurface = createFakeThemeSurface(false, 'en');

    const controller = createAppShellController({
      storage,
      navigation,
      themeSurface,
    });
    expect(themeSurface.appliedHistory).toHaveLength(1);

    // Non-surface settings must NOT trigger redundant themeSurface.apply() calls
    controller.setNavPosition('left');
    controller.setStartPage('timer');
    controller.setSnowfallEnabled(true);
    controller.setShowWorldClockSeconds(false);
    controller.setAlarmSoundId('bell');
    controller.setTimerSoundId('marimba');
    controller.setGraduallyIncreaseSound(false);
    expect(themeSurface.appliedHistory).toHaveLength(1);

    // Surface-affecting settings MUST invoke themeSurface.apply()
    controller.setPaletteId('ocean');
    expect(themeSurface.appliedHistory).toHaveLength(2);
    controller.setCustomAccentHex('#FF6600');
    expect(themeSurface.appliedHistory).toHaveLength(3);
    controller.setAnimationsEnabled(false);
    expect(themeSurface.appliedHistory).toHaveLength(4);
    controller.setLocale('ru');
    expect(themeSurface.appliedHistory).toHaveLength(5);
    controller.setThemeMode('amoled');
    expect(themeSurface.appliedHistory).toHaveLength(6);

    controller.dispose();
  });
});
