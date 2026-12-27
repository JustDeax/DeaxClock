import type { TimeProvider } from '../domain';
import {
  createAppShellController,
  type AppShellController,
  type AudioPort,
  type KeyValueStoragePort,
  type NavigationLocationPort,
  type NotificationPort,
  type StructuredStorePort,
  type ThemeSurfacePort,
} from '../application';
import {
  BrowserNotificationAdapter,
  DomThemeSurfaceAdapter,
  HashNavigationAdapter,
  IndexedDbAdapter,
  LocalStorageAdapter,
  SystemTimeProvider,
  WebAudioAdapter,
} from '../infrastructure';

export interface AppContainer {
  readonly timeProvider: TimeProvider;
  readonly keyValueStorage: KeyValueStoragePort;
  readonly structuredStore: StructuredStorePort;
  readonly audio: AudioPort;
  readonly notifications: NotificationPort;
  readonly navigation: NavigationLocationPort;
  readonly themeSurface: ThemeSurfacePort;
  readonly appShell: AppShellController;
  dispose(): void;
}

export function createAppContainer(): AppContainer {
  const timeProvider = new SystemTimeProvider();
  const keyValueStorage = new LocalStorageAdapter();
  const structuredStore = new IndexedDbAdapter();
  const audio = new WebAudioAdapter();
  const notifications = new BrowserNotificationAdapter();
  const navigation = new HashNavigationAdapter();
  const themeSurface = new DomThemeSurfaceAdapter();

  const appShell = createAppShellController({
    storage: keyValueStorage,
    navigation,
    themeSurface,
  });

  return {
    timeProvider,
    keyValueStorage,
    structuredStore,
    audio,
    notifications,
    navigation,
    themeSurface,
    appShell,
    dispose(): void {
      audio.stop();
      appShell.dispose();
    },
  };
}
