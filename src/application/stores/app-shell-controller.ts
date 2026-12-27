import {
  DEFAULT_APP_SETTINGS,
  isHexColor,
  resolveTheme,
  validateAppSettings,
  type AppSettings,
  type DockPosition,
  type PaletteId,
  type PanelId,
  type ResolvedTheme,
  type SoundPresetId,
  type TabId,
  type ThemeMode,
} from '../../domain';
import type {
  KeyValueStoragePort,
  NavigationLocationPort,
  ThemeSurfacePort,
} from '../ports';
import { createExternalStore, type ExternalStore } from './external-store';
import { STORAGE_KEYS } from './storage-keys';

export const SETTINGS_STORAGE_KEY = STORAGE_KEYS.settings;

export interface AppShellState {
  readonly activeTab: TabId;
  readonly activePanel: PanelId | null;
  readonly settings: AppSettings;
  readonly resolvedTheme: ResolvedTheme;
  readonly lastStorageError: string | null;
}

export interface AppShellControllerDeps {
  readonly storage: KeyValueStoragePort;
  readonly navigation: NavigationLocationPort;
  readonly themeSurface: ThemeSurfacePort;
}

export interface AppShellController extends ExternalStore<AppShellState> {
  setActiveTab(tab: TabId): void;
  openPanel(panel: PanelId): void;
  closePanel(): void;
  togglePanel(panel: PanelId): void;
  setThemeMode(mode: ThemeMode): void;
  setPaletteId(paletteId: PaletteId): void;
  setCustomAccentHex(hex: string | null): void;
  setNavPosition(navPosition: DockPosition): void;
  setStartPage(startPage: TabId): void;
  setAnimationsEnabled(enabled: boolean): void;
  setAlarmSoundId(soundId: SoundPresetId): void;
  setTimerSoundId(soundId: SoundPresetId): void;
  setGraduallyIncreaseSound(enabled: boolean): void;
  restoreSettings(settings: AppSettings): void;
  resetSettings(): void;
  dispose(): void;
}

function loadSettings(storage: KeyValueStoragePort): {
  readonly settings: AppSettings;
  readonly error: string | null;
} {
  const readResult = storage.getItem(SETTINGS_STORAGE_KEY);
  if (!readResult.ok) {
    return { settings: DEFAULT_APP_SETTINGS, error: readResult.error.message };
  }

  if (readResult.value === null) {
    return { settings: DEFAULT_APP_SETTINGS, error: null };
  }

  try {
    const parsed: unknown = JSON.parse(readResult.value);
    const validated = validateAppSettings(parsed);
    if (!validated.ok) {
      return { settings: DEFAULT_APP_SETTINGS, error: validated.error.message };
    }
    return { settings: validated.value, error: null };
  } catch (parseError: unknown) {
    const message =
      parseError instanceof Error
        ? parseError.message
        : 'Failed to parse stored settings JSON.';
    return { settings: DEFAULT_APP_SETTINGS, error: message };
  }
}

export function createAppShellController(
  deps: AppShellControllerDeps,
): AppShellController {
  const { storage, navigation, themeSurface } = deps;

  const loaded = loadSettings(storage);
  let systemPrefersDark = themeSurface.getSystemPrefersDark();

  const initialTab = navigation.getCurrentTab() ?? loaded.settings.startPage;
  const initialResolvedTheme = resolveTheme(
    loaded.settings.themeMode,
    systemPrefersDark,
  );

  const store = createExternalStore<AppShellState>({
    activeTab: initialTab,
    activePanel: null,
    settings: loaded.settings,
    resolvedTheme: initialResolvedTheme,
    lastStorageError: loaded.error,
  });

  const syncSurface = (
    settings: AppSettings,
    resolvedTheme: ResolvedTheme,
  ): void => {
    themeSurface.apply({
      resolvedTheme,
      paletteId: settings.paletteId,
      customAccentHex: settings.customAccentHex,
      animationsEnabled: settings.animationsEnabled,
    });
  };

  syncSurface(loaded.settings, initialResolvedTheme);
  navigation.setTab(initialTab);

  const updateSettings = (
    updater: (current: AppSettings) => AppSettings,
  ): void => {
    const currentState = store.getSnapshot();
    const nextSettings = updater(currentState.settings);
    const nextResolvedTheme = resolveTheme(
      nextSettings.themeMode,
      systemPrefersDark,
    );

    const writeResult = storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(nextSettings),
    );

    syncSurface(nextSettings, nextResolvedTheme);

    store.setState({
      ...currentState,
      settings: nextSettings,
      resolvedTheme: nextResolvedTheme,
      lastStorageError: writeResult.ok ? null : writeResult.error.message,
    });
  };

  const unsubscribeNavigation = navigation.subscribe((tab) => {
    store.updateState((current) =>
      current.activeTab === tab ? current : { ...current, activeTab: tab },
    );
  });

  const unsubscribeTheme = themeSurface.subscribeSystemPrefersDark(
    (prefersDark) => {
      systemPrefersDark = prefersDark;
      const current = store.getSnapshot();
      const nextResolved = resolveTheme(
        current.settings.themeMode,
        systemPrefersDark,
      );
      if (nextResolved !== current.resolvedTheme) {
        syncSurface(current.settings, nextResolved);
        store.setState({
          ...current,
          resolvedTheme: nextResolved,
        });
      }
    },
  );

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,

    setActiveTab(tab: TabId): void {
      navigation.setTab(tab);
      store.updateState((current) =>
        current.activeTab === tab ? current : { ...current, activeTab: tab },
      );
    },

    openPanel(panel: PanelId): void {
      store.updateState((current) =>
        current.activePanel === panel
          ? current
          : { ...current, activePanel: panel },
      );
    },

    closePanel(): void {
      store.updateState((current) =>
        current.activePanel === null
          ? current
          : { ...current, activePanel: null },
      );
    },

    togglePanel(panel: PanelId): void {
      store.updateState((current) => ({
        ...current,
        activePanel: current.activePanel === panel ? null : panel,
      }));
    },

    setThemeMode(themeMode: ThemeMode): void {
      updateSettings((current) => ({ ...current, themeMode }));
    },

    setPaletteId(paletteId: PaletteId): void {
      updateSettings((current) => ({
        ...current,
        paletteId,
        customAccentHex: null,
      }));
    },

    setCustomAccentHex(hex: string | null): void {
      const normalized =
        hex !== null && isHexColor(hex) ? hex.toUpperCase() : null;
      updateSettings((current) => ({
        ...current,
        customAccentHex: normalized,
      }));
    },

    setNavPosition(navPosition: DockPosition): void {
      updateSettings((current) => ({ ...current, navPosition }));
    },

    setStartPage(startPage: TabId): void {
      updateSettings((current) => ({ ...current, startPage }));
    },

    setAnimationsEnabled(animationsEnabled: boolean): void {
      updateSettings((current) => ({ ...current, animationsEnabled }));
    },

    setAlarmSoundId(alarmSoundId: SoundPresetId): void {
      updateSettings((current) => ({ ...current, alarmSoundId }));
    },

    setTimerSoundId(timerSoundId: SoundPresetId): void {
      updateSettings((current) => ({ ...current, timerSoundId }));
    },

    setGraduallyIncreaseSound(graduallyIncreaseSound: boolean): void {
      updateSettings((current) => ({ ...current, graduallyIncreaseSound }));
    },

    restoreSettings(settings: AppSettings): void {
      updateSettings(() => settings);
    },

    resetSettings(): void {
      updateSettings(() => DEFAULT_APP_SETTINGS);
    },

    dispose(): void {
      unsubscribeNavigation();
      unsubscribeTheme();
    },
  };
}
