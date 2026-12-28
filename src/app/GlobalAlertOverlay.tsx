import { useEffect, useSyncExternalStore } from 'react';
import {
  formatDurationHms,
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

function phaseName(phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return 'Work Time';
    case 'short-break':
      return 'Break Time';
    case 'long-break':
      return 'Long Break Time';
  }
}

export function GlobalAlertOverlay({ container }: GlobalAlertOverlayProps) {
  const { alertService, alarm, pomodoro } = container;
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
              ? `${activeAlert.count} Alarms Ringing`
              : 'Alarm'}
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
            Sound blocked by browser · Tap to play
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
            Snooze (10 min)
          </Button>
          <Button
            variant="filled"
            size="xl"
            onClick={() => {
              alarm.dismissRinging();
            }}
          >
            Dismiss
          </Button>
        </div>
      </div>
    );
  }

  // Fullscreen Expressive Alert Overlay for Pomodoro & Timer completion
  const isPomodoro = activeAlert.kind === 'pomodoro';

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
            {phaseName(activeAlert.completedPhase)} complete · Up next:{' '}
            <strong style={{ color: 'var(--md-sys-color-on-surface)' }}>
              {phaseName(activeAlert.nextPhase)}
            </strong>
          </>
        ) : activeAlert.label !== null && activeAlert.label.length > 0 ? (
          `Timer finished · ${activeAlert.label}`
        ) : (
          'Timer finished'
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
          Sound blocked by browser · Tap to play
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
            Start {phaseName(activeAlert.nextPhase)}
          </Button>
        )}

        <Button
          variant={isPomodoro ? 'tonal' : 'filled'}
          size="xl"
          onClick={() => {
            alertService.dismissAlert();
          }}
        >
          Dismiss
        </Button>
      </div>
    </div>
  );
}
