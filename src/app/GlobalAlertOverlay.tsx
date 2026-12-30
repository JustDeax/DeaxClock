import { useEffect, useSyncExternalStore } from 'react';
import {
  formatDurationHms,
  localizeBuiltInTimerLabel,
  t,
  type AppLocale,
  type DurationMs,
  type PomodoroPhase,
} from '../application';
import {
  AlarmIcon,
  Button,
  CheckIcon,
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

function formatCompactDuration(ms: DurationMs): string {
  const full = formatDurationHms(ms);
  return full.startsWith('00:') ? full.slice(3) : full;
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
          <AlarmIcon size={60} filled />
        </div>

        <div className="md-ring-overlay-copy">
          <span className="md-ring-overlay-pill">
            {activeAlert.count > 1
              ? t(locale, 'alert.alarmsRingingCount', {
                  count: activeAlert.count,
                })
              : t(locale, 'nav.alarm')}
          </span>

          <div
            id="global-alarm-title"
            className="md-ring-overlay-time md-tabular-nums"
          >
            {activeAlert.timeLabel}
          </div>

          {activeAlert.label.length > 0 && (
            <div className="md-ring-overlay-label">{activeAlert.label}</div>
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

        <div className="md-alert-actions">
          <Button
            variant="tonal"
            size="xl"
            className="md-alert-btn"
            leadingIcon={<SnoozeIcon size={22} />}
            onClick={() => {
              alarm.snoozeRinging(10);
            }}
          >
            {t(locale, 'alert.snoozeMinutes', { minutes: 10 })}
          </Button>
          <Button
            variant="filled"
            size="xl"
            className="md-alert-btn md-alert-btn--dismiss"
            leadingIcon={<CheckIcon size={22} />}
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
  const compactDuration = isPomodoro
    ? ''
    : formatCompactDuration(activeAlert.durationMs);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="global-alert-title"
      className={`md-ring-overlay ${isPomodoro ? 'md-ring-overlay--tertiary' : ''}`}
    >
      <div
        className={`md-ring-pulse-badge ${isPomodoro ? 'md-ring-pulse-badge--tertiary' : ''}`}
      >
        {isPomodoro ? (
          <PomodoroIcon size={60} filled />
        ) : (
          <HourglassIcon size={60} filled />
        )}
      </div>

      <div className="md-ring-overlay-copy">
        <span className="md-ring-overlay-pill">
          {isPomodoro
            ? t(locale, 'nav.pomodoro')
            : localizedTimerLabel !== null && localizedTimerLabel.length > 0
              ? localizedTimerLabel
              : t(locale, 'nav.timer')}
        </span>

        <h2 id="global-alert-title" className="md-ring-overlay-headline">
          {isPomodoro
            ? activeAlert.nextPhase === 'work'
              ? t(locale, 'alert.pomodoroReadyToFocus')
              : t(locale, 'alert.pomodoroTimeForBreak')
            : t(locale, 'timer.timesUp')}
        </h2>

        <div className="md-ring-overlay-label md-tabular-nums">
          {isPomodoro ? (
            <>
              {t(locale, 'alert.pomodoroCompletePrefix', {
                phase: phaseName(locale, activeAlert.completedPhase),
              })}{' '}
              <strong style={{ color: 'var(--md-sys-color-on-surface)' }}>
                {phaseName(locale, activeAlert.nextPhase)}
              </strong>
            </>
          ) : (
            t(locale, 'alert.timerDurationFinished', {
              duration: compactDuration,
            })
          )}
        </div>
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

      <div className="md-alert-actions">
        {isPomodoro && (
          <Button
            variant="filled"
            size="xl"
            className="md-alert-btn"
            leadingIcon={<PlayIcon size={22} />}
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
          className="md-alert-btn md-alert-btn--dismiss"
          leadingIcon={<CheckIcon size={22} />}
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
