import { useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  splitDurationMs,
  type PomodoroController,
  type PomodoroPhase,
} from '../../application';
import {
  Barrel,
  Button,
  Card,
  Chip,
  CircularProgress,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  SkipNextIcon,
  Switch,
  type CircularProgressTone,
} from '../../ui';

export interface PomodoroPageProps {
  readonly controller: PomodoroController;
}

function getPhaseLabel(phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return 'Work Time';
    case 'short-break':
      return 'Break Time';
    case 'long-break':
      return 'Long Break Time';
  }
}

function getRingTone(
  phase: PomodoroPhase,
  status: 'idle' | 'running' | 'paused',
): CircularProgressTone {
  if (status === 'paused' || phase !== 'work') {
    return 'tertiary';
  }
  return 'primary';
}

function formatCompactCountdown(
  hours: number,
  minutes: number,
  seconds: number,
): string {
  const full = formatDurationHms(durationPartsToMs({ hours, minutes, seconds }));
  return hours === 0 ? full.slice(3) : full;
}

export function PomodoroPage({ controller }: PomodoroPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );

  const { state, snapshot } = view;
  const { config } = state;
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';

  const workParts = splitDurationMs(config.workDurationMs);
  const breakParts = splitDurationMs(config.shortBreakDurationMs);
  const longBreakParts = splitDurationMs(config.longBreakDurationMs);

  const phaseLabel = getPhaseLabel(state.phase);
  const countdownText = formatCompactCountdown(
    snapshot.displayParts.hours,
    snapshot.displayParts.minutes,
    snapshot.displayParts.seconds,
  );

  const hasTotals =
    state.totalWorkMs > 0 ||
    state.totalBreakMs > 0 ||
    state.completedWorkCount > 0 ||
    state.completedShortBreakCount > 0 ||
    state.completedLongBreakCount > 0;

  return (
    <section
      aria-labelledby="pomodoro-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 id="pomodoro-heading" className="md-headline-medium m-0">
            Pomodoro
          </h1>
          <Chip variant={state.phase === 'work' ? 'primary' : 'tertiary'}>
            {phaseLabel}
          </Chip>
        </div>

        {hasTotals && (
          <Button
            variant="text"
            size="sm"
            onClick={() => {
              controller.resetAll();
            }}
          >
            Reset Session Totals
          </Button>
        )}
      </div>

      {/* Top Row: Expressive Circular Progress + Big Controls */}
      <Card
        variant="elevated"
        padding="lg"
        className="flex flex-col items-center gap-7"
      >
        <CircularProgress
          progress={snapshot.progress}
          size={248}
          strokeWidth={12}
          tone={getRingTone(state.phase, state.status)}
          ariaLabel={`Pomodoro ${phaseLabel} progress`}
        >
          <Chip variant={state.phase === 'work' ? 'primary' : 'tertiary'}>
            {phaseLabel}
          </Chip>
          <span
            className={`md-display-medium md-tabular-nums mt-2.5 ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
          >
            {countdownText}
          </span>
          <span
            className="md-body-small mt-1"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            {isRunning ? 'In progress' : isPaused ? 'Paused' : 'Ready'}
          </span>
        </CircularProgress>

        {/* Big Buttons: Next time | Start/Stop | Reset */}
        <div className="flex w-full flex-wrap items-center justify-center gap-3 sm:gap-4">
          <Button
            variant="tonal"
            size="lg"
            leadingIcon={<SkipNextIcon size={19} />}
            onClick={() => {
              controller.nextPhase();
            }}
          >
            Next Time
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
            disabled={state.status === 'idle'}
            onClick={() => {
              controller.resetPhase();
            }}
          >
            Reset
          </Button>
        </div>
      </Card>

      {/* Barrel Durations Card: Work Time | Space | Break Time + Long Break Option */}
      <Card variant="filled" padding="lg" className="flex flex-col gap-6">
        <div className="flex flex-col items-center justify-around gap-8 md:flex-row md:gap-10">
          {/* Work Time: 2 Big Barrels (Hours 0-99, Minutes 0-59) */}
          <div className="flex flex-col items-center gap-3">
            <h2 className="md-title-large m-0">Work Time</h2>
            <div className="flex items-center gap-2 sm:gap-3">
              <Barrel
                value={workParts.hours}
                min={0}
                max={99}
                active={snapshot.barrelsActive}
                label="Hours"
                size="lg"
                onChange={(hours) => {
                  controller.updateConfig({
                    workDurationMs: durationPartsToMs({
                      hours,
                      minutes: workParts.minutes,
                    }),
                  });
                }}
              />
              <span className="md-display-medium pb-7" aria-hidden="true">
                :
              </span>
              <Barrel
                value={workParts.minutes}
                min={0}
                max={59}
                active={snapshot.barrelsActive}
                label="Minutes"
                size="lg"
                onChange={(minutes) => {
                  controller.updateConfig({
                    workDurationMs: durationPartsToMs({
                      hours: workParts.hours,
                      minutes,
                    }),
                  });
                }}
              />
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden h-36 w-px md:block"
            style={{ backgroundColor: 'var(--md-sys-color-outline-variant)' }}
          />
          <hr className="md-divider w-full md:hidden" />

          {/* Break Time: 2 Big Barrels (Hours 0-99, Minutes 0-59) */}
          <div className="flex flex-col items-center gap-3">
            <h2 className="md-title-large m-0">Break Time</h2>
            <div className="flex items-center gap-2 sm:gap-3">
              <Barrel
                value={breakParts.hours}
                min={0}
                max={99}
                active={snapshot.barrelsActive}
                label="Hours"
                size="lg"
                onChange={(hours) => {
                  controller.updateConfig({
                    shortBreakDurationMs: durationPartsToMs({
                      hours,
                      minutes: breakParts.minutes,
                    }),
                  });
                }}
              />
              <span className="md-display-medium pb-7" aria-hidden="true">
                :
              </span>
              <Barrel
                value={breakParts.minutes}
                min={0}
                max={59}
                active={snapshot.barrelsActive}
                label="Minutes"
                size="lg"
                onChange={(minutes) => {
                  controller.updateConfig({
                    shortBreakDurationMs: durationPartsToMs({
                      hours: breakParts.hours,
                      minutes,
                    }),
                  });
                }}
              />
            </div>
          </div>
        </div>

        <hr className="md-divider" />

        {/* Enable Long Break Time Switch + Long Break Barrels */}
        <div className="flex flex-col gap-5">
          <Switch
            checked={config.longBreakEnabled}
            onCheckedChange={(enabled) => {
              controller.updateConfig({ longBreakEnabled: enabled });
            }}
            label="Enable long break time"
            description="Automatically take a longer break after completing a set number of work cycles."
          />

          {config.longBreakEnabled && (
            <div className="flex flex-col items-center justify-around gap-8 pt-2 sm:flex-row">
              <div className="flex flex-col items-center gap-3">
                <h3 className="md-title-large m-0">Long Break Time</h3>
                <div className="flex items-center gap-2 sm:gap-3">
                  <Barrel
                    value={longBreakParts.hours}
                    min={0}
                    max={99}
                    active={snapshot.barrelsActive}
                    label="Hours"
                    size="lg"
                    onChange={(hours) => {
                      controller.updateConfig({
                        longBreakDurationMs: durationPartsToMs({
                          hours,
                          minutes: longBreakParts.minutes,
                        }),
                      });
                    }}
                  />
                  <span className="md-display-medium pb-7" aria-hidden="true">
                    :
                  </span>
                  <Barrel
                    value={longBreakParts.minutes}
                    min={0}
                    max={59}
                    active={snapshot.barrelsActive}
                    label="Minutes"
                    size="lg"
                    onChange={(minutes) => {
                      controller.updateConfig({
                        longBreakDurationMs: durationPartsToMs({
                          hours: longBreakParts.hours,
                          minutes,
                        }),
                      });
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <h3 className="md-title-medium m-0">Every break time</h3>
                <div className="flex items-center gap-3">
                  <Barrel
                    value={config.longBreakInterval}
                    min={2}
                    max={12}
                    active={snapshot.barrelsActive}
                    label="Cycles"
                    size="md"
                    formatValue={(val) => String(val)}
                    onChange={(interval) => {
                      controller.updateConfig({ longBreakInterval: interval });
                    }}
                  />
                  <span
                    className="md-body-medium max-w-[10rem] pb-5"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    work sessions before long break
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Below: Current Status Card */}
      <Card variant="outlined" padding="md">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <span
              className="md-label-medium uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Current Phase
            </span>
            <span className="md-title-large">{phaseLabel}</span>
            <span
              className="md-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Completed of this type: {snapshot.currentPhaseCount}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <span
              className="md-label-medium uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Total Work Time
            </span>
            <span className="md-title-large md-tabular-nums">
              {formatDurationHms(state.totalWorkMs)}
            </span>
            <span
              className="md-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              {state.completedWorkCount} work sessions completed
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <span
              className="md-label-medium uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Total Break Time
            </span>
            <span className="md-title-large md-tabular-nums">
              {formatDurationHms(state.totalBreakMs)}
            </span>
            <span
              className="md-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              {state.completedShortBreakCount} short ·{' '}
              {state.completedLongBreakCount} long · Total{' '}
              {formatDurationHms(snapshot.totalSessionMs)}
            </span>
          </div>
        </div>
      </Card>
    </section>
  );
}
