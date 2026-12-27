import { useRef, useState, useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  type TimerController,
} from '../../application';
import {
  Barrel,
  BookmarkIcon,
  Button,
  Card,
  Chip,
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

function getStatusLabel(status: 'idle' | 'running' | 'paused' | 'finished'): string {
  switch (status) {
    case 'idle':
      return 'Ready';
    case 'running':
      return 'Running';
    case 'paused':
      return 'Paused';
    case 'finished':
      return "Time's up!";
  }
}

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

export function TimerPage({ controller }: TimerPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [showSavedSection, setShowSavedSection] = useState(true);
  const savedSectionRef = useRef<HTMLElement | null>(null);

  const { state, snapshot } = view;
  const { hours, minutes, seconds } = snapshot.displayParts;
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';
  const isFinished = state.status === 'finished';
  const canStart =
    isRunning ||
    (isPaused && snapshot.remainingMs > 0) ||
    state.configuredDurationMs > 0;
  const canReset = state.status !== 'idle';

  const handleSavedTimersClick = (): void => {
    if (!showSavedSection) {
      setShowSavedSection(true);
      return;
    }
    savedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      aria-labelledby="timer-heading"
      className="md-animate-page flex flex-col gap-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 id="timer-heading" className="md-headline-medium m-0">
            Timer
          </h1>
          {state.activeLabel !== null && (
            <Chip variant="primary">{state.activeLabel}</Chip>
          )}
          {isFinished && <Chip variant="tertiary">Time&apos;s up!</Chip>}
        </div>
      </div>

      {/* Main Countdown Card: Circular Progress + 3 Big Barrels + Big Action Buttons */}
      <Card
        variant="elevated"
        padding="lg"
        className="flex flex-col items-center gap-8"
      >
        <div className="flex w-full flex-col items-center justify-center gap-8 lg:flex-row lg:gap-12">
          {/* Expressive MD3 Circular Progress Ring */}
          <CircularProgress
            progress={snapshot.progress}
            size={236}
            strokeWidth={11}
            tone={getRingTone(state.status)}
            ariaLabel="Timer progress"
          >
            <Chip
              variant={
                isRunning ? 'primary' : isPaused || isFinished ? 'tertiary' : 'surface'
              }
            >
              {getStatusLabel(state.status)}
            </Chip>
            <span
              className={`md-display-small md-tabular-nums mt-2.5 ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
            >
              {formatDurationHms(durationPartsToMs(snapshot.displayParts))}
            </span>
            <span
              className="md-body-small mt-1"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              of {formatDurationHms(state.configuredDurationMs)}
            </span>
          </CircularProgress>

          {/* 3 Big Barrels: Hours (0-99) | Minutes (0-59) | Seconds (0-59) */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-3">
            <Barrel
              value={hours}
              min={0}
              max={99}
              active={snapshot.barrelsActive}
              blinking={snapshot.isBlinking}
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
            <span
              className={`md-display-medium pb-7 ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
              aria-hidden="true"
            >
              :
            </span>
            <Barrel
              value={minutes}
              min={0}
              max={59}
              active={snapshot.barrelsActive}
              blinking={snapshot.isBlinking}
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
            <span
              className={`md-display-medium pb-7 ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
              aria-hidden="true"
            >
              :
            </span>
            <Barrel
              value={seconds}
              min={0}
              max={59}
              active={snapshot.barrelsActive}
              blinking={snapshot.isBlinking}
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
        </div>

        {/* Big Action Buttons: Saved Timers | Start/Stop | Reset */}
        <div className="flex w-full flex-wrap items-center justify-center gap-3 sm:gap-4">
          <Button
            variant="tonal"
            size="lg"
            leadingIcon={<BookmarkIcon size={19} />}
            onClick={handleSavedTimersClick}
          >
            Saved Timers ({state.savedTimers.length})
          </Button>

          <Button
            variant="filled"
            size="xl"
            leadingIcon={isRunning ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
            disabled={!canStart}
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

      {/* Saved Timers Grid: First Item = Add Big Button Card */}
      {showSavedSection && (
        <section
          ref={savedSectionRef}
          aria-labelledby="saved-timers-heading"
          className="flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="saved-timers-heading" className="md-title-large m-0">
              Saved Timers
            </h2>
            <span
              className="md-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Click any timer name to edit inline
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* First item: card with only Add big button */}
            <Card
              variant="outlined"
              padding="lg"
              className="flex min-h-[11rem] items-center justify-center border-dashed"
            >
              <Button
                variant="tonal"
                size="xl"
                leadingIcon={<PlusIcon size={24} />}
                onClick={() => {
                  setAddModalOpen(true);
                }}
              >
                Add Timer
              </Button>
            </Card>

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
        </section>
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
