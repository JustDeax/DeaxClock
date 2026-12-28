import { useState, useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  type DurationMs,
  type TimerController,
} from '../../application';
import {
  Barrel,
  Button,
  CircularProgress,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  ResetIcon,
  type CircularProgressTone,
} from '../../ui';
import { AddSavedTimerWindow } from './AddSavedTimerWindow';
import { SavedTimerCard } from './SavedTimerCard';

export interface TimerPageProps {
  readonly controller: TimerController;
}

const QUICK_PRESETS: readonly {
  readonly label: string;
  readonly durationMs: DurationMs;
}[] = [
  { label: '1m', durationMs: 60_000 },
  { label: '3m', durationMs: 180_000 },
  { label: '5m', durationMs: 300_000 },
  { label: '10m', durationMs: 600_000 },
  { label: '15m', durationMs: 900_000 },
  { label: '30m', durationMs: 1_800_000 },
  { label: '1h', durationMs: 3_600_000 },
];

function getRingTone(
  status: 'idle' | 'running' | 'paused' | 'finished',
): CircularProgressTone {
  switch (status) {
    case 'paused':
      return 'tertiary';
    case 'finished':
      return 'error';
    case 'idle':
    case 'running':
      return 'primary';
  }
}

function formatRingCountdown(
  hours: number,
  minutes: number,
  seconds: number,
): string {
  const full = formatDurationHms(durationPartsToMs({ hours, minutes, seconds }));
  return hours === 0 ? full.slice(3) : full;
}

function formatCompactDuration(ms: DurationMs): string {
  const full = formatDurationHms(ms);
  return full.startsWith('00:') ? full.slice(3) : full;
}

export function TimerPage({ controller }: TimerPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [addModalOpen, setAddModalOpen] = useState(false);

  const { state, snapshot } = view;
  const { hours, minutes, seconds } = snapshot.displayParts;
  const isIdle = state.status === 'idle';
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';
  const isFinished = state.status === 'finished';

  const canStart =
    isRunning ||
    (isPaused && snapshot.remainingMs > 0) ||
    state.configuredDurationMs > 0;

  const ringSubtitle = isFinished
    ? "Time's up!"
    : isPaused
      ? state.activeLabel !== null
        ? `${state.activeLabel} · Paused`
        : 'Paused'
      : state.activeLabel !== null
        ? state.activeLabel
        : `of ${formatCompactDuration(state.configuredDurationMs)}`;

  return (
    <section
      aria-label="Timer"
      className="md-animate-page flex flex-1 flex-col gap-8"
    >
      {isIdle ? (
        /* Idle Setup Stage: Seamless Barrel Picker + Quick Presets + Hero Start + Saved Timers */
        <div
          className={`md-center-stage ${state.savedTimers.length > 0 ? 'justify-start pt-4 sm:pt-8' : ''}`}
        >
          <div className="md-time-picker-stage flex items-center justify-center gap-2 sm:gap-4">
            <Barrel
              value={hours}
              min={0}
              max={99}
              active={snapshot.barrelsActive}
              label="Hours"
              size="lg"
              onChange={(nextHours) => {
                controller.setDurationParts({
                  hours: nextHours,
                  minutes,
                  seconds,
                });
              }}
            />
            <span className="md-time-sep pb-6" aria-hidden="true">
              :
            </span>
            <Barrel
              value={minutes}
              min={0}
              max={59}
              active={snapshot.barrelsActive}
              label="Minutes"
              size="lg"
              onChange={(nextMinutes) => {
                controller.setDurationParts({
                  hours,
                  minutes: nextMinutes,
                  seconds,
                });
              }}
            />
            <span className="md-time-sep pb-6" aria-hidden="true">
              :
            </span>
            <Barrel
              value={seconds}
              min={0}
              max={59}
              active={snapshot.barrelsActive}
              label="Seconds"
              size="lg"
              onChange={(nextSeconds) => {
                controller.setDurationParts({
                  hours,
                  minutes,
                  seconds: nextSeconds,
                });
              }}
            />
          </div>

          {/* Quick Duration Preset Chips */}
          <div
            role="group"
            aria-label="Quick duration presets"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                data-selected={
                  state.configuredDurationMs === preset.durationMs
                    ? 'true'
                    : 'false'
                }
                onClick={() => {
                  controller.setDurationMs(preset.durationMs);
                }}
                className="md-preset-chip md-tabular-nums"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Hero Start Action */}
          <div className="md-controls-row">
            <Button
              variant="hero"
              leadingIcon={<PlayIcon size={24} />}
              disabled={!canStart}
              onClick={() => {
                controller.toggleStartPause();
              }}
            >
              Start
            </Button>
          </div>

          {/* Compact Saved Timers Section (No dashed borders) */}
          <section
            aria-labelledby="saved-timers-heading"
            className="mt-2 flex w-full max-w-[920px] flex-col gap-4 pb-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="saved-timers-heading"
                className="md-title-medium m-0"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                Saved Timers
                {state.savedTimers.length > 0
                  ? ` (${state.savedTimers.length})`
                  : ''}
              </h2>

              <Button
                variant="tonal"
                size="sm"
                leadingIcon={<PlusIcon size={16} />}
                onClick={() => {
                  setAddModalOpen(true);
                }}
              >
                Add Timer
              </Button>
            </div>

            {state.savedTimers.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {state.savedTimers.map((saved) => (
                  <SavedTimerCard
                    key={saved.id}
                    timer={saved}
                    isActive={state.activeSavedTimerId === saved.id}
                    onStart={(id) => {
                      controller.startSavedTimer(id);
                    }}
                    onRename={(id, nextName) => {
                      controller.renameSavedTimer(id, nextName);
                    }}
                    onDelete={(id) => {
                      controller.deleteSavedTimer(id);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Active Countdown Stage: Giant Expressive Ring Directly on Surface */
        <div className="md-center-stage">
          <CircularProgress
            progress={snapshot.progress}
            strokeWidth={10}
            tone={getRingTone(state.status)}
            ariaLabel="Timer progress"
          >
            <span
              role="timer"
              aria-live="off"
              className={`md-ring-digits md-tabular-nums ${hours > 0 ? 'md-ring-digits--has-hours' : ''} ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
            >
              {formatRingCountdown(hours, minutes, seconds)}
            </span>
            <span className="md-ring-sub truncate max-w-full px-2">
              {ringSubtitle}
            </span>
          </CircularProgress>

          <div className="md-controls-row">
            <Button
              variant="surface"
              size="circle"
              aria-label="Reset timer"
              title="Reset"
              leadingIcon={<ResetIcon size={22} />}
              onClick={() => {
                controller.reset();
              }}
            />

            <Button
              variant="hero"
              running={isRunning}
              leadingIcon={
                isRunning ? <PauseIcon size={24} /> : <PlayIcon size={24} />
              }
              disabled={!canStart}
              onClick={() => {
                controller.toggleStartPause();
              }}
            >
              {isRunning ? 'Pause' : isPaused ? 'Resume' : 'Restart'}
            </Button>
          </div>
        </div>
      )}

      <AddSavedTimerWindow
        open={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
        }}
        initialDurationMs={state.configuredDurationMs}
        onSave={({ id, name, durationMs }) => {
          controller.addSavedTimer(id, name, durationMs);
        }}
      />
    </section>
  );
}
