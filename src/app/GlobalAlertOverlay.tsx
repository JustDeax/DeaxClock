import { useEffect, useSyncExternalStore } from 'react';
import {
  formatDurationHms,
  localizeBuiltInTimerLabel,
  t,
  type AppLocale,
  type PomodoroPhase,
} from '../application';
import {
  AlarmIcon,
  Button,
  HourglassIcon,
  PlayIcon,
  PomodoroIcon,
  SnoozeIcon,
  VolumeIcon,
} from '../ui';
import type { AppContainer } from './container';

export interface GlobalAlertOverlayProps {
  readonly container: AppContainer;
}

function phaseName(locale: AppLocale, phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return t(locale, 'pomodoro.phase.workTime');
    case 'short-break':
      return t(locale, 'pomodoro.phase.breakTime');
    case 'long-break':
      return t(locale, 'pomodoro.phase.longBreakTime');
  }
}

export function GlobalAlertOverlay({ container }: GlobalAlertOverlayProps) {
  const { appShell, alertService, alarm, pomodoro } = container;
  const locale = useSyncExternalStore(
    appShell.subscribe,
    () => appShell.getSnapshot().settings.locale,
  );
  const alertState = useSyncExternalStore(
    alertService.subscribe,
    alertService.getSnapshot,
  );

  // Unlock Web Audio API cleanly on the user's very first interaction anywhere in the app
  useEffect(() => {
    if (alertState.isAudioUnlocked) {
      return;
    }

    const handleFirstInteraction = (): void => {
      void alertService.unlockAudio();
    };

    window.addEventListener('pointerdown', handleFirstInteraction, {
      passive: true,
      once: true,
    });
    window.addEventListener('keydown', handleFirstInteraction, {
      passive: true,
      once: true,
    });

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [alertService, alertState.isAudioUnlocked]);

  const { activeAlert, audioAutoplayBlocked } = alertState;

  useEffect(() => {
    if (activeAlert === null) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (activeAlert.kind === 'alarm') {
        alarm.dismissRinging();
      } else {
        alertService.dismissAlert();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeAlert, alarm, alertService]);

  if (activeAlert === null) {
    return null;
  }

  // Fullscreen Expressive Ringing Overlay for Alarm
  if (activeAlert.kind === 'alarm') {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="global-alarm-title"
        className="md-ring-overlay"
      >
        <div className="md-ring-pulse-badge">
          <AlarmIcon size={52} />
        </div>

        <div
          id="global-alarm-title"
          className="md-ring-overlay-time md-tabular-nums"
        >
          {activeAlert.timeLabel}
        </div>

        <div className="md-ring-overlay-label">
          {activeAlert.label.length > 0
            ? activeAlert.label
            : activeAlert.count > 1
              ? t(locale, 'alert.alarmsRingingCount', {
                  count: activeAlert.count,
                })
              : t(locale, 'alert.alarmDefault')}
        </div>

        {audioAutoplayBlocked && (
          <Button
            variant="surface"
            size="md"
            leadingIcon={<VolumeIcon size={18} />}
            onClick={() => {
              void alertService.retryBlockedAlertSound();
            }}
          >
            {t(locale, 'alert.soundBlocked')}
          </Button>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3.5">
          <Button
            variant="tonal"
            size="xl"
            leadingIcon={<SnoozeIcon size={20} />}
            onClick={() => {
              alarm.snoozeRinging(10);
            }}
          >
            {t(locale, 'alert.snoozeMinutes', { minutes: 10 })}
          </Button>
          <Button
            variant="filled"
            size="xl"
            onClick={() => {
              alarm.dismissRinging();
            }}
          >
            {t(locale, 'common.dismiss')}
          </Button>
        </div>
      </div>
    );
  }

  // Fullscreen Expressive Alert Overlay for Pomodoro & Timer completion
  const isPomodoro = activeAlert.kind === 'pomodoro';
  const localizedTimerLabel = isPomodoro
    ? null
    : localizeBuiltInTimerLabel(locale, activeAlert.label);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="global-alert-title"
      className="md-ring-overlay"
    >
      <div
        className={`md-ring-pulse-badge ${isPomodoro ? 'md-ring-pulse-badge--tertiary' : ''}`}
      >
        {isPomodoro ? <PomodoroIcon size={52} /> : <HourglassIcon size={52} />}
      </div>

      <div
        id="global-alert-title"
        className="md-ring-overlay-time md-tabular-nums"
      >
        {isPomodoro ? '00:00' : formatDurationHms(activeAlert.durationMs)}
      </div>

      <div className="md-ring-overlay-label max-w-xl">
        {isPomodoro ? (
          <>
            {t(locale, 'alert.pomodoroCompletePrefix', {
              phase: phaseName(locale, activeAlert.completedPhase),
            })}{' '}
            <strong style={{ color: 'var(--md-sys-color-on-surface)' }}>
              {phaseName(locale, activeAlert.nextPhase)}
            </strong>
          </>
        ) : localizedTimerLabel !== null && localizedTimerLabel.length > 0 ? (
          t(locale, 'alert.timerFinishedWithLabel', {
            label: localizedTimerLabel,
          })
        ) : (
          t(locale, 'alert.timerFinished')
        )}
      </div>

      {audioAutoplayBlocked && (
        <Button
          variant="surface"
          size="md"
          leadingIcon={<VolumeIcon size={18} />}
          onClick={() => {
            void alertService.retryBlockedAlertSound();
          }}
        >
          {t(locale, 'alert.soundBlocked')}
        </Button>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-3.5">
        {isPomodoro && (
          <Button
            variant="filled"
            size="xl"
            leadingIcon={<PlayIcon size={20} />}
            onClick={() => {
              alertService.dismissAlert();
              pomodoro.start();
            }}
          >
            {t(locale, 'alert.startNextPhase', {
              phase: phaseName(locale, activeAlert.nextPhase),
            })}
          </Button>
        )}

        <Button
          variant={isPomodoro ? 'tonal' : 'filled'}
          size="xl"
          onClick={() => {
            alertService.dismissAlert();
          }}
        >
          {t(locale, 'common.dismiss')}
        </Button>
      </div>
    </div>
  );
}
