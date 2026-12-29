import {
  formatAlarmTime,
  formatDurationHms,
  localizeBuiltInTimerLabel,
  t,
  type AlarmItem,
  type AppLocale,
  type AppSettings,
  type DurationMs,
  type PomodoroPhase,
  type SoundPresetId,
} from '../../domain';
import type {
  AudioPort,
  NotificationPermissionState,
  NotificationPort,
} from '../ports';
import {
  createExternalStore,
  type ExternalStore,
  type PomodoroPhaseCompletedEvent,
  type TimerFinishedEvent,
} from '../stores';

export type ActiveAlertBanner =
  | {
      readonly kind: 'alarm';
      readonly alarmId: string;
      readonly timeLabel: string;
      readonly label: string;
      readonly count: number;
    }
  | {
      readonly kind: 'pomodoro';
      readonly completedPhase: PomodoroPhase;
      readonly nextPhase: PomodoroPhase;
    }
  | {
      readonly kind: 'timer';
      readonly label: string | null;
      readonly durationMs: DurationMs;
    };

export interface AlertViewState {
  readonly activeAlert: ActiveAlertBanner | null;
  readonly isAudioUnlocked: boolean;
  readonly audioAutoplayBlocked: boolean;
  readonly isSoundPlaying: boolean;
  readonly notificationPermission: NotificationPermissionState;
}

export interface AlertServiceDeps {
  readonly audio: AudioPort;
  readonly notifications: NotificationPort;
  readonly getSettings: () => AppSettings;
}

export interface AlertService extends ExternalStore<AlertViewState> {
  unlockAudio(): Promise<boolean>;
  retryBlockedAlertSound(): Promise<void>;
  previewSound(preset: SoundPresetId): void;
  stopSound(): void;
  dismissAlert(): void;
  clearAlarmAlert(): void;
  clearTimerAlert(): void;
  clearPomodoroAlert(): void;
  getNotificationPermission(): NotificationPermissionState;
  requestNotificationPermission(): Promise<NotificationPermissionState>;
  notifyTimerFinished(event: TimerFinishedEvent): void;
  notifyPomodoroPhaseCompleted(event: PomodoroPhaseCompletedEvent): void;
  notifyAlarmsTriggered(alarms: readonly AlarmItem[]): void;
}

function formatPhaseLabel(locale: AppLocale, phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return t(locale, 'pomodoro.phase.work');
    case 'short-break':
      return t(locale, 'pomodoro.phase.shortBreak');
    case 'long-break':
      return t(locale, 'pomodoro.phase.longBreak');
  }
}

export function createAlertService(deps: AlertServiceDeps): AlertService {
  const { audio, notifications, getSettings } = deps;

  let lastSoundRequest: {
    readonly preset: SoundPresetId;
    readonly loop: boolean;
    readonly graduallyIncrease: boolean;
  } | null = null;

  const store = createExternalStore<AlertViewState>({
    activeAlert: null,
    isAudioUnlocked: false,
    audioAutoplayBlocked: false,
    isSoundPlaying: false,
    notificationPermission: notifications.getPermission(),
  });

  const playConfiguredSound = (
    preset: SoundPresetId,
    loop: boolean,
    graduallyIncreaseOverride?: boolean,
  ): void => {
    const settings = getSettings();
    const graduallyIncrease =
      graduallyIncreaseOverride ?? settings.graduallyIncreaseSound;
    lastSoundRequest = { preset, loop, graduallyIncrease };
    const result = audio.playPreset(preset, {
      graduallyIncrease,
      loop,
    });

    const autoplayBlocked =
      !result.ok && result.error.code === 'AUDIO_AUTOPLAY_BLOCKED';

    store.updateState((current) => ({
      ...current,
      isAudioUnlocked: result.ok ? true : current.isAudioUnlocked,
      audioAutoplayBlocked: autoplayBlocked,
      isSoundPlaying: result.ok ? true : audio.isPlaying(),
    }));
  };

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,

    async unlockAudio(): Promise<boolean> {
      const result = await audio.unlock();
      if (result.ok) {
        store.updateState((current) =>
          current.isAudioUnlocked && !current.audioAutoplayBlocked
            ? current
            : {
                ...current,
                isAudioUnlocked: true,
                audioAutoplayBlocked: false,
              },
        );
        return true;
      }
      if (result.error.code === 'AUDIO_AUTOPLAY_BLOCKED') {
        store.updateState((current) => ({
          ...current,
          audioAutoplayBlocked: true,
        }));
      }
      return false;
    },

    async retryBlockedAlertSound(): Promise<void> {
      const unlocked = await this.unlockAudio();
      if (unlocked && lastSoundRequest !== null) {
        playConfiguredSound(
          lastSoundRequest.preset,
          lastSoundRequest.loop,
          lastSoundRequest.graduallyIncrease,
        );
      }
    },

    previewSound(preset: SoundPresetId): void {
      playConfiguredSound(preset, false, false);
    },

    stopSound(): void {
      audio.stop();
      lastSoundRequest = null;
      store.updateState((current) => ({
        ...current,
        isSoundPlaying: false,
        audioAutoplayBlocked: false,
      }));
    },

    dismissAlert(): void {
      audio.stop();
      lastSoundRequest = null;
      store.updateState((current) => ({
        ...current,
        activeAlert: null,
        isSoundPlaying: false,
        audioAutoplayBlocked: false,
      }));
    },

    clearAlarmAlert(): void {
      const activeAlert = store.getSnapshot().activeAlert;
      if (activeAlert !== null && activeAlert.kind !== 'alarm') {
        return;
      }
      audio.stop();
      lastSoundRequest = null;
      store.updateState((current) => ({
        ...current,
        activeAlert:
          current.activeAlert?.kind === 'alarm' ? null : current.activeAlert,
        isSoundPlaying: false,
        audioAutoplayBlocked: false,
      }));
    },

    clearTimerAlert(): void {
      if (store.getSnapshot().activeAlert?.kind !== 'timer') {
        return;
      }
      audio.stop();
      lastSoundRequest = null;
      store.updateState((current) => ({
        ...current,
        activeAlert:
          current.activeAlert?.kind === 'timer' ? null : current.activeAlert,
        isSoundPlaying: false,
        audioAutoplayBlocked: false,
      }));
    },

    clearPomodoroAlert(): void {
      if (store.getSnapshot().activeAlert?.kind !== 'pomodoro') {
        return;
      }
      audio.stop();
      lastSoundRequest = null;
      store.updateState((current) => ({
        ...current,
        activeAlert:
          current.activeAlert?.kind === 'pomodoro'
            ? null
            : current.activeAlert,
        isSoundPlaying: false,
        audioAutoplayBlocked: false,
      }));
    },

    getNotificationPermission(): NotificationPermissionState {
      return notifications.getPermission();
    },

    async requestNotificationPermission(): Promise<NotificationPermissionState> {
      const permission = await notifications.requestPermission();
      store.updateState((current) => ({
        ...current,
        notificationPermission: permission,
      }));
      return permission;
    },

    notifyTimerFinished(event: TimerFinishedEvent): void {
      const settings = getSettings();
      store.updateState((current) => ({
        ...current,
        activeAlert: {
          kind: 'timer',
          label: event.label,
          durationMs: event.durationMs,
        },
      }));

      playConfiguredSound(settings.timerSoundId, true);

      const { locale } = settings;
      const localizedLabel = localizeBuiltInTimerLabel(locale, event.label);
      const title =
        localizedLabel !== null && localizedLabel.length > 0
          ? t(locale, 'notify.timerFinishedTitleWithLabel', {
              label: localizedLabel,
            })
          : t(locale, 'notify.timerFinishedTitle');
      const body = t(locale, 'notify.timerFinishedBody', {
        duration: formatDurationHms(event.durationMs),
      });

      void notifications.notify({
        title,
        body,
        tag: 'deax-clock-timer',
      });
    },

    notifyPomodoroPhaseCompleted(event: PomodoroPhaseCompletedEvent): void {
      const settings = getSettings();
      store.updateState((current) => ({
        ...current,
        activeAlert: {
          kind: 'pomodoro',
          completedPhase: event.completedPhase,
          nextPhase: event.nextPhase,
        },
      }));

      playConfiguredSound(settings.timerSoundId, true);

      const { locale } = settings;
      const finishedLabel = formatPhaseLabel(locale, event.completedPhase);
      const nextLabel = formatPhaseLabel(locale, event.nextPhase);

      void notifications.notify({
        title: t(locale, 'notify.pomodoroCompleteTitle', {
          phase: finishedLabel,
        }),
        body: t(locale, 'notify.pomodoroCompleteBody', { phase: nextLabel }),
        tag: 'deax-clock-pomodoro',
      });
    },

    notifyAlarmsTriggered(alarms: readonly AlarmItem[]): void {
      const first = alarms[0];
      if (first === undefined) {
        return;
      }

      const settings = getSettings();
      const formattedTime = formatAlarmTime(first.hours, first.minutes);

      store.updateState((current) => ({
        ...current,
        activeAlert: {
          kind: 'alarm',
          alarmId: first.id,
          timeLabel: formattedTime,
          label: first.label,
          count: alarms.length,
        },
      }));

      playConfiguredSound(settings.alarmSoundId, true);

      const { locale } = settings;
      const title =
        first.label.length > 0
          ? t(locale, 'notify.alarmTitleWithLabel', {
              time: formattedTime,
              label: first.label,
            })
          : t(locale, 'notify.alarmTitle', { time: formattedTime });
      const body =
        alarms.length > 1
          ? t(locale, 'notify.alarmBodyMultiple', { count: alarms.length })
          : t(locale, 'notify.alarmBodySingle');

      void notifications.notify({
        title,
        body,
        tag: `deax-clock-alarm-${first.id}`,
      });
    },
  };
}
