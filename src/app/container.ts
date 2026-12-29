import type { TimeProvider } from '../domain';
import {
  createAlarmController,
  createAlertService,
  createAppShellController,
  createBackupService,
  createPomodoroController,
  createStatisticsController,
  createStopwatchController,
  createTimerController,
  createWorldClockController,
  type AlarmController,
  type AlertService,
  type AppShellController,
  type AudioPort,
  type BackupService,
  type CitySearchPort,
  type FileTransferPort,
  type ImageColorExtractorPort,
  type InstallPromptPort,
  type NavigationLocationPort,
  type NotificationPort,
  type PomodoroController,
  type SchedulerPort,
  type SessionRepository,
  type StatisticsController,
  type StopwatchController,
  type ThemeSurfacePort,
  type TimerController,
  type VersionedStateStoragePort,
  type WorldClockController,
} from '../application';
import {
  BrowserFileTransferAdapter,
  BrowserInstallPromptAdapter,
  BrowserNotificationAdapter,
  BrowserSchedulerAdapter,
  DomThemeApplier,
  HashNavigationAdapter,
  ImageColorExtractor,
  IndexedDbSessionRepository,
  LocalStorageAdapter,
  OpenMeteoCitySearchAdapter,
  SystemTimeProvider,
  WebAudioSoundAdapter,
} from '../infrastructure';

export interface AppContainer {
  readonly timeProvider: TimeProvider;
  readonly scheduler: SchedulerPort;
  readonly storage: VersionedStateStoragePort;
  readonly sessionRepository: SessionRepository;
  readonly audio: AudioPort;
  readonly notifications: NotificationPort;
  readonly navigation: NavigationLocationPort;
  readonly themeSurface: ThemeSurfacePort;
  readonly imageColorExtractor: ImageColorExtractorPort;
  readonly fileTransfer: FileTransferPort;
  readonly installPrompt: InstallPromptPort;
  readonly citySearch: CitySearchPort;
  readonly alertService: AlertService;
  readonly appShell: AppShellController;
  readonly worldClock: WorldClockController;
  readonly timer: TimerController;
  readonly pomodoro: PomodoroController;
  readonly stopwatch: StopwatchController;
  readonly alarm: AlarmController;
  readonly statistics: StatisticsController;
  readonly backupService: BackupService;
  dispose(): void;
}

export function createAppContainer(): AppContainer {
  const timeProvider = new SystemTimeProvider();
  const scheduler = new BrowserSchedulerAdapter();
  const storage = new LocalStorageAdapter();
  const sessionRepository = new IndexedDbSessionRepository({
    fallbackStorage: storage,
  });
  const audio = new WebAudioSoundAdapter();
  const notifications = new BrowserNotificationAdapter();
  const navigation = new HashNavigationAdapter();
  const themeSurface = new DomThemeApplier();
  const imageColorExtractor = new ImageColorExtractor();
  const fileTransfer = new BrowserFileTransferAdapter();
  const installPrompt = new BrowserInstallPromptAdapter();
  const citySearch = new OpenMeteoCitySearchAdapter();

  const appShell = createAppShellController({
    storage,
    navigation,
    themeSurface,
    timeProvider,
  });

  const alertService = createAlertService({
    audio,
    notifications,
    getSettings: () => appShell.getSnapshot().settings,
  });

  const statistics = createStatisticsController({
    sessionRepository,
    timeProvider,
  });

  const handleSessionCompleted = (
    session: Parameters<StatisticsController['recordSession']>[0],
  ): void => {
    void statistics.recordSession(session);
  };

  const handleUserAudioInteraction = (): void => {
    void alertService.unlockAudio();
  };

  const worldClock = createWorldClockController({
    timeProvider,
    storage,
    scheduler,
    getLocale: () => appShell.getSnapshot().settings.locale,
  });

  let lastObservedLocale = appShell.getSnapshot().settings.locale;
  const unsubscribeLocaleSync = appShell.subscribe(() => {
    const nextLocale = appShell.getSnapshot().settings.locale;
    if (nextLocale !== lastObservedLocale) {
      lastObservedLocale = nextLocale;
      worldClock.syncNow();
    }
  });

  const timer = createTimerController({
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted: handleSessionCompleted,
    onTimerFinished: (event) => {
      alertService.notifyTimerFinished(event);
    },
    onStopAlertAudio: () => {
      alertService.clearTimerAlert();
    },
    onUserAudioInteraction: handleUserAudioInteraction,
  });

  const pomodoro = createPomodoroController({
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted: handleSessionCompleted,
    onPhaseCompleted: (event) => {
      alertService.notifyPomodoroPhaseCompleted(event);
    },
    onStopAlertAudio: () => {
      alertService.clearPomodoroAlert();
    },
    onUserAudioInteraction: handleUserAudioInteraction,
  });

  const stopwatch = createStopwatchController({
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted: handleSessionCompleted,
  });

  const alarm = createAlarmController({
    timeProvider,
    storage,
    scheduler,
    onAlarmsTriggered: (alarms) => {
      alertService.notifyAlarmsTriggered(alarms);
    },
    onStopAlertAudio: () => {
      alertService.clearAlarmAlert();
    },
    onUserAudioInteraction: handleUserAudioInteraction,
  });

  const backupService = createBackupService({
    timeProvider,
    sessionRepository,
    appShell,
    worldClock,
    timer,
    pomodoro,
    stopwatch,
    alarm,
    statistics,
  });

  void statistics.hydrate();
  void timeProvider.syncUtcOffset();

  return {
    timeProvider,
    scheduler,
    storage,
    sessionRepository,
    audio,
    notifications,
    navigation,
    themeSurface,
    imageColorExtractor,
    fileTransfer,
    installPrompt,
    citySearch,
    alertService,
    appShell,
    worldClock,
    timer,
    pomodoro,
    stopwatch,
    alarm,
    statistics,
    backupService,
    dispose(): void {
      unsubscribeLocaleSync();
      audio.stop();
      installPrompt.dispose();
      worldClock.dispose();
      timer.dispose();
      pomodoro.dispose();
      stopwatch.dispose();
      alarm.dispose();
      appShell.dispose();
    },
  };
}
