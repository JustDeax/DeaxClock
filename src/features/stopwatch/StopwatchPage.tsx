import { useMemo, useSyncExternalStore } from 'react';
import {
  formatStopwatchTime,
  type StopwatchController,
} from '../../application';
import {
  Button,
  Card,
  Chip,
  FlagIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
} from '../../ui';

export interface StopwatchPageProps {
  readonly controller: StopwatchController;
}

export function StopwatchPage({ controller }: StopwatchPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );

  const { state, snapshot } = view;
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';
  const isIdle = state.status === 'idle';
  const canLap =
    isRunning || (isPaused && (snapshot.currentLap?.deltaMs ?? 0) > 0);
  const canReset = !isIdle;

  const reversedLaps = useMemo(
    () => [...state.laps].reverse(),
    [state.laps],
  );

  return (
    <section
      aria-labelledby="stopwatch-heading"
      className="md-animate-page flex flex-col gap-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 id="stopwatch-heading" className="md-headline-medium m-0">
            Stopwatch
          </h1>
          {isRunning && <Chip variant="primary">Running</Chip>}
          {isPaused && <Chip variant="tertiary">Paused</Chip>}
        </div>
      </div>

      {/* Main Stopwatch Display & Big Action Controls */}
      <Card
        variant="elevated"
        padding="lg"
        className="flex flex-col items-center gap-8 py-10 sm:py-12"
      >
        <div
          role="timer"
          aria-live="off"
          aria-label="Stopwatch elapsed time"
          className={`md-stopwatch-readout md-tabular-nums text-center ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
        >
          {snapshot.formatted.text}
        </div>

        <div className="flex w-full flex-wrap items-center justify-center gap-3 sm:gap-4">
          <Button
            variant="tonal"
            size="lg"
            leadingIcon={<FlagIcon size={19} />}
            disabled={!canLap}
            onClick={() => {
              controller.lap();
            }}
          >
            Lap
          </Button>

          <Button
            variant="filled"
            size="xl"
            leadingIcon={
              isRunning ? <PauseIcon size={22} /> : <PlayIcon size={22} />
            }
            onClick={() => {
              controller.toggleStartPause();
            }}
            className="min-w-[10.5rem]"
          >
            {isRunning ? 'Pause' : isPaused ? 'Resume' : 'Start'}
          </Button>

          <Button
            variant="outlined"
            size="lg"
            leadingIcon={<ResetIcon size={19} />}
            disabled={!canReset}
            onClick={() => {
              controller.reset();
            }}
          >
            Reset
          </Button>
        </div>
      </Card>

      {/* Laps Grid: First Item = Current Dynamic Lap */}
      <section aria-labelledby="stopwatch-laps-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="stopwatch-laps-heading" className="md-title-large m-0">
            Laps {state.laps.length > 0 ? `(${state.laps.length})` : ''}
          </h2>
          {snapshot.currentLap === null && (
            <span
              className="md-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Start the stopwatch and tap Lap to capture split deltas
            </span>
          )}
        </div>

        {snapshot.currentLap !== null && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* First Item: Current Dynamic Lap */}
            <Card
              variant="elevated"
              padding="md"
              className="flex flex-col gap-4"
              style={{ borderColor: 'var(--md-sys-color-primary)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <Chip variant="primary">Lap #{snapshot.currentLap.index}</Chip>
                <span
                  className="md-label-small uppercase"
                  style={{ color: 'var(--md-sys-color-primary)' }}
                >
                  Current
                </span>
              </div>

              <div
                className={`md-headline-small md-tabular-nums ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
              >
                {formatStopwatchTime(snapshot.currentLap.totalElapsedMs).text}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span
                  className="md-body-small"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  Delta
                </span>
                <span
                  className="md-title-medium md-tabular-nums"
                  style={{ color: 'var(--md-sys-color-primary)' }}
                >
                  +{formatStopwatchTime(snapshot.currentLap.deltaMs).text}
                </span>
              </div>
            </Card>

            {/* Recorded Laps (Newest First) */}
            {reversedLaps.map((lap) => (
              <Card
                key={lap.index}
                variant="filled"
                padding="md"
                interactive
                className="flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Chip>Lap #{lap.index}</Chip>
                  <span
                    className="md-label-medium md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    +{formatStopwatchTime(lap.deltaMs).text}
                  </span>
                </div>

                <div className="md-headline-small md-tabular-nums">
                  {formatStopwatchTime(lap.totalElapsedMs).text}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className="md-body-small"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Split delta
                  </span>
                  <span
                    className="md-body-medium md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    +{formatStopwatchTime(lap.deltaMs).text}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
