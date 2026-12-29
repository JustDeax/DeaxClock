import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  t,
  type AppLocale,
  type DurationMs,
  type SavedTimer,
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
  useGridReorder,
  type CircularProgressTone,
} from '../../ui';
import { AddSavedTimerWindow } from './AddSavedTimerWindow';
import { SavedTimerCard } from './SavedTimerCard';

export interface TimerPageProps {
  readonly controller: TimerController;
  readonly locale: AppLocale;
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

function getLocalizedPresetName(
  id: string | null,
  rawName: string,
  locale: AppLocale,
): string {
  if (id === 'default-quick-break' && rawName === 'Quick Break') {
    return t(locale, 'timer.preset.quickBreak');
  }
  if (id === 'default-focus-sprint' && rawName === 'Focus Sprint') {
    return t(locale, 'timer.preset.focusSprint');
  }
  if (id === 'default-deep-work' && rawName === 'Deep Work') {
    return t(locale, 'timer.preset.deepWork');
  }
  return rawName;
}

function getSavedTimerDisplayName(
  timer: SavedTimer,
  locale: AppLocale,
): string {
  return getLocalizedPresetName(timer.id, timer.name, locale);
}

export function TimerPage({ controller, locale }: TimerPageProps) {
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

  const savedTimerIds = useMemo(
    () => state.savedTimers.map((timer) => timer.id),
    [state.savedTimers],
  );

  const reorder = useGridReorder({
    ids: savedTimerIds,
    onReorder: (orderedIds) => {
      controller.reorderSavedTimers(orderedIds);
    },
  });

  const canStart =
    isRunning ||
    (isPaused && snapshot.remainingMs > 0) ||
    state.configuredDurationMs > 0;

  const localizedActiveLabel =
    state.activeLabel !== null
      ? getLocalizedPresetName(state.activeSavedTimerId, state.activeLabel, locale)
      : null;

  const ringSubtitle = isFinished
    ? t(locale, 'timer.timesUp')
    : isPaused
      ? localizedActiveLabel !== null
        ? t(locale, 'timer.pausedWithLabel', { label: localizedActiveLabel })
        : t(locale, 'timer.paused')
      : localizedActiveLabel !== null
        ? localizedActiveLabel
        : t(locale, 'timer.ofDuration', {
            duration: formatCompactDuration(state.configuredDurationMs),
          });

  const hoursLabel = t(locale, 'common.hours');
  const minutesLabel = t(locale, 'common.minutes');
  const secondsLabel = t(locale, 'common.seconds');

  return (
    <section
      aria-label={t(locale, 'timer.sectionAria')}
      className="md-animate-page flex flex-1 flex-col gap-8"
    >
      {isIdle ? (
        /* Idle Setup Stage: Optically Centered Barrel Picker + Hero Start + Saved Timers */
        <div className="md-timer-idle-stage">
          <div className="md-timer-hero-group">
            <div className="md-time-picker-stage flex items-center justify-center gap-2.5 sm:gap-5 lg:gap-6">
              <Barrel
                value={hours}
                min={0}
                max={99}
                active={snapshot.barrelsActive}
                label={hoursLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: hoursLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: hoursLabel,
                })}
                size="xl"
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
                label={minutesLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: minutesLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: minutesLabel,
                })}
                size="xl"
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
                label={secondsLabel}
                decreaseLabel={t(locale, 'common.decreaseUnit', {
                  label: secondsLabel,
                })}
                increaseLabel={t(locale, 'common.increaseUnit', {
                  label: secondsLabel,
                })}
                size="xl"
                onChange={(nextSeconds) => {
                  controller.setDurationParts({
                    hours,
                    minutes,
                    seconds: nextSeconds,
                  });
                }}
              />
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
                {t(locale, 'common.start')}
              </Button>
            </div>
          </div>

          {/* Compact Saved Timers Section (Reorderable, No dashed borders) */}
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
                {t(locale, 'timer.savedTimers')}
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
                {t(locale, 'timer.addTimer')}
              </Button>
            </div>

            {state.savedTimers.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {state.savedTimers.map((saved) => {
                  const displayName = getSavedTimerDisplayName(saved, locale);
                  return (
                    <SavedTimerCard
                      key={saved.id}
                      timer={saved}
                      displayName={displayName}
                      locale={locale}
                      isActive={state.activeSavedTimerId === saved.id}
                      itemProps={reorder.getItemProps(saved.id)}
                      handleProps={
                        reorder.canReorder
                          ? reorder.getHandleProps(saved.id, displayName, {
                              ariaLabel: t(locale, 'common.reorderAria', {
                                item: displayName,
                              }),
                              title: t(locale, 'common.reorderTitle'),
                            })
                          : undefined
                      }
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
                  );
                })}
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
            ariaLabel={t(locale, 'timer.progressAria')}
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
              aria-label={t(locale, 'timer.resetAria')}
              title={t(locale, 'common.reset')}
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
              {isRunning
                ? t(locale, 'common.pause')
                : isPaused
                  ? t(locale, 'common.resume')
                  : t(locale, 'common.restart')}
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
        locale={locale}
        onSave={({ id, name, durationMs }) => {
          controller.addSavedTimer(id, name, durationMs);
        }}
      />
    </section>
  );
}
