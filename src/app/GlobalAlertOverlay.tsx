import { useEffect, useSyncExternalStore } from 'react';
import {
  formatDurationHms,
  type PomodoroPhase,
} from '../application';
import {
  AlarmIcon,
  Button,
  Chip,
  CloseIcon,
  HourglassIcon,
  IconButton,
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

  // Alarm gets a prominent centered M3 alert dialog across any open tab
  if (activeAlert.kind === 'alarm') {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="global-alarm-title"
        className="md-window-scrim md-animate-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div className="md-alert-banner md-animate-window flex w-full max-w-md flex-col items-center gap-6 p-7 text-center">
          <div
            className="md-animate-ring-pulse flex h-20 w-20 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--md-sys-color-primary-container)',
              color: 'var(--md-sys-color-on-primary-container)',
            }}
          >
            <AlarmIcon size={38} />
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <Chip variant="primary">
              {activeAlert.count > 1
                ? `${activeAlert.count} Alarms Ringing`
                : 'Alarm Ringing'}
            </Chip>
            <h2
              id="global-alarm-title"
              className="md-display-medium md-tabular-nums m-0 mt-1"
            >
              {activeAlert.timeLabel}
            </h2>
            {activeAlert.label.length > 0 && (
              <p
                className="md-title-medium m-0"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                {activeAlert.label}
              </p>
            )}
          </div>

          {audioAutoplayBlocked && (
            <Button
              variant="tonal"
              size="sm"
              leadingIcon={<VolumeIcon size={16} />}
              onClick={() => {
                void alertService.retryBlockedAlertSound();
              }}
            >
              Sound blocked by browser · Tap to play
            </Button>
          )}

          <div className="flex w-full flex-col gap-3 sm:flex-row">
            <Button
              variant="tonal"
              size="lg"
              leadingIcon={<SnoozeIcon size={18} />}
              onClick={() => {
                alarm.snoozeRinging(10);
              }}
              className="flex-1"
            >
              Snooze 10m
            </Button>
            <Button
              variant="filled"
              size="lg"
              onClick={() => {
                alarm.dismissRinging();
              }}
              className="flex-1"
            >
              Stop Alarm
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Pomodoro & Timer get a crisp high-visibility floating M3 banner at top center across all tabs
  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed top-4 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2"
    >
      <div className="md-alert-banner md-animate-window flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor:
                  activeAlert.kind === 'pomodoro'
                    ? 'var(--md-sys-color-tertiary-container)'
                    : 'var(--md-sys-color-primary-container)',
                color:
                  activeAlert.kind === 'pomodoro'
                    ? 'var(--md-sys-color-on-tertiary-container)'
                    : 'var(--md-sys-color-on-primary-container)',
              }}
            >
              {activeAlert.kind === 'pomodoro' ? (
                <PomodoroIcon size={22} />
              ) : (
                <HourglassIcon size={22} />
              )}
            </span>

            <div className="min-w-0">
              {activeAlert.kind === 'pomodoro' ? (
                <>
                  <h2 className="md-title-medium m-0">
                    Pomodoro: {phaseName(activeAlert.completedPhase)} complete
                  </h2>
                  <p
                    className="md-body-medium m-0 mt-0.5"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Session saved to statistics. Up next:{' '}
                    <strong>{phaseName(activeAlert.nextPhase)}</strong>.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="md-title-medium m-0">
                    {activeAlert.label !== null && activeAlert.label.length > 0
                      ? `Timer finished: ${activeAlert.label}`
                      : 'Timer finished'}
                  </h2>
                  <p
                    className="md-body-medium m-0 mt-0.5"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Completed {formatDurationHms(activeAlert.durationMs)} countdown.
                  </p>
                </>
              )}
            </div>
          </div>

          <IconButton
            icon={<CloseIcon size={18} />}
            label="Dismiss notification"
            variant="standard"
            size="sm"
            onClick={() => {
              alertService.dismissAlert();
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {audioAutoplayBlocked && (
            <Button
              variant="text"
              size="sm"
              leadingIcon={<VolumeIcon size={16} />}
              onClick={() => {
                void alertService.retryBlockedAlertSound();
              }}
            >
              Play sound
            </Button>
          )}

          {activeAlert.kind === 'pomodoro' && (
            <Button
              variant="filled"
              size="sm"
              leadingIcon={<PlayIcon size={15} />}
              onClick={() => {
                alertService.dismissAlert();
                pomodoro.start();
              }}
            >
              Start {phaseName(activeAlert.nextPhase)}
            </Button>
          )}

          <Button
            variant="tonal"
            size="sm"
            onClick={() => {
              alertService.dismissAlert();
            }}
          >
            Stop / Dismiss
          </Button>
        </div>
      </div>
    </div>
  );
}
