import {
  formatAlarmTime,
  formatDurationHms,
  type AlarmItem,
  type AppSettings,
  type PomodoroPhase,
  type SoundPresetId,
} from '../../domain';
import type {
  AudioPort,
  NotificationPermissionState,
  NotificationPort,
} from '../ports';
import type {
  PomodoroPhaseCompletedEvent,
  TimerFinishedEvent,
} from '../stores';

export interface AlertServiceDeps {
  readonly audio: AudioPort;
  readonly notifications: NotificationPort;
  readonly getSettings: () => AppSettings;
}

export interface AlertService {
  unlockAudio(): Promise<void>;
  previewSound(preset: SoundPresetId): void;
  stopSound(): void;
  getNotificationPermission(): NotificationPermissionState;
  requestNotificationPermission(): Promise<NotificationPermissionState>;
  notifyTimerFinished(event: TimerFinishedEvent): void;
  notifyPomodoroPhaseCompleted(event: PomodoroPhaseCompletedEvent): void;
  notifyAlarmsTriggered(alarms: readonly AlarmItem[]): void;
}

function formatPhaseLabel(phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return 'Work';
    case 'short-break':
      return 'Short Break';
    case 'long-break':
      return 'Long Break';
  }
}

export function createAlertService(deps: AlertServiceDeps): AlertService {
  const { audio, notifications, getSettings } = deps;

  return {
    async unlockAudio(): Promise<void> {
      const result = await audio.unlock();
      if (!result.ok && result.error.code !== 'AUDIO_UNSUPPORTED') {
        console.debug('Audio unlock deferred:', result.error.message);
      }
    },

    previewSound(preset: SoundPresetId): void {
      const settings = getSettings();
      void audio.playPreset(preset, {
        graduallyIncrease: settings.graduallyIncreaseSound,
        loop: false,
      });
    },

    stopSound(): void {
      audio.stop();
    },

    getNotificationPermission(): NotificationPermissionState {
      return notifications.getPermission();
    },

    async requestNotificationPermission(): Promise<NotificationPermissionState> {
      return notifications.requestPermission();
    },

    notifyTimerFinished(event: TimerFinishedEvent): void {
      const settings = getSettings();
      void audio.playPreset(settings.timerSoundId, {
        graduallyIncrease: settings.graduallyIncreaseSound,
        loop: false,
      });

      const title =
        event.label !== null && event.label.length > 0
          ? `Timer finished: ${event.label}`
          : 'Timer finished';
      const body = `Completed ${formatDurationHms(event.durationMs)} countdown.`;

      void notifications.notify({
        title,
        body,
        tag: 'deax-clock-timer',
      });
    },

    notifyPomodoroPhaseCompleted(event: PomodoroPhaseCompletedEvent): void {
      const settings = getSettings();
      void audio.playPreset(settings.timerSoundId, {
        graduallyIncrease: settings.graduallyIncreaseSound,
        loop: false,
      });

      const finishedLabel = formatPhaseLabel(event.completedPhase);
      const nextLabel = formatPhaseLabel(event.nextPhase);

      void notifications.notify({
        title: `Pomodoro: ${finishedLabel} complete`,
        body: `Up next: ${nextLabel}.`,
        tag: 'deax-clock-pomodoro',
      });
    },

    notifyAlarmsTriggered(alarms: readonly AlarmItem[]): void {
      const first = alarms[0];
      if (first === undefined) {
        return;
      }

      const settings = getSettings();
      void audio.playPreset(settings.alarmSoundId, {
        graduallyIncrease: settings.graduallyIncreaseSound,
        loop: true,
      });

      const formattedTime = formatAlarmTime(first.hours, first.minutes);
      const title =
        first.label.length > 0
          ? `Alarm ${formattedTime} — ${first.label}`
          : `Alarm ${formattedTime}`;
      const body =
        alarms.length > 1
          ? `${alarms.length} alarms triggered.`
          : 'Tap to dismiss or snooze.';

      void notifications.notify({
        title,
        body,
        tag: `deax-clock-alarm-${first.id}`,
      });
    },
  };
}
