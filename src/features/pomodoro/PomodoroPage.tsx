import { Suspense, lazy, useState, useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  t,
  type AppLocale,
  type PomodoroController,
  type PomodoroPhase,
  type TranslationKey,
} from '../../application';
import {
  Button,
  CircularProgress,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  SkipNextIcon,
  SlidersIcon,
} from '../../ui';
const LazyPomodoroIntervalsWindow = lazy(() =>
  import('./PomodoroIntervalsWindow').then((m) => ({
    default: m.PomodoroIntervalsWindow,
  })),
);

export interface PomodoroPageProps {
  readonly controller: PomodoroController;
  readonly locale: AppLocale;
}

type PhaseTone = 'primary' | 'tertiary' | 'secondary';

const PHASE_ITEMS: readonly {
  readonly phase: PomodoroPhase;
  readonly labelKey: TranslationKey;
  readonly tone: PhaseTone;
}[] = [
  { phase: 'work', labelKey: 'pomodoro.phase.work', tone: 'primary' },
  {
    phase: 'short-break',
    labelKey: 'pomodoro.phase.shortBreak',
    tone: 'tertiary',
  },
  {
    phase: 'long-break',
    labelKey: 'pomodoro.phase.longBreak',
    tone: 'secondary',
  },
];

function getPhaseTone(phase: PomodoroPhase): PhaseTone {
  switch (phase) {
    case 'work':
      return 'primary';
    case 'short-break':
      return 'tertiary';
    case 'long-break':
      return 'secondary';
  }
}

function getPhaseSubtitle(
  phase: PomodoroPhase,
  isPaused: boolean,
  locale: AppLocale,
): string {
  const base =
    phase === 'work'
      ? t(locale, 'pomodoro.phase.workFocus')
      : phase === 'short-break'
        ? t(locale, 'pomodoro.phase.shortBreak')
        : t(locale, 'pomodoro.phase.longBreak');
  return isPaused ? t(locale, 'pomodoro.phasePaused', { phase: base }) : base;
}

function formatCompactCountdown(
  hours: number,
  minutes: number,
  seconds: number,
): string {
  const full = formatDurationHms(durationPartsToMs({ hours, minutes, seconds }));
  return hours === 0 ? full.slice(3) : full;
}

export function PomodoroPage({ controller, locale }: PomodoroPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [intervalsOpen, setIntervalsOpen] = useState(false);

  const { state, snapshot } = view;
  const { config } = state;
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';

  const phaseTone = getPhaseTone(state.phase);
  const { hours, minutes, seconds } = snapshot.displayParts;
  const countdownText = formatCompactCountdown(hours, minutes, seconds);

  const upcomingPhase: PomodoroPhase =
    state.phase === 'work'
      ? config.longBreakEnabled &&
        state.workCyclesSinceLongBreak + 1 >= config.longBreakInterval
        ? 'long-break'
        : 'short-break'
      : 'work';

  const totalDots = config.longBreakEnabled ? config.longBreakInterval : 4;
  const completedDots = config.longBreakEnabled
    ? state.phase === 'long-break'
      ? totalDots
      : state.workCyclesSinceLongBreak % totalDots
    : state.completedWorkCount % 4;
  const currentDotIndex =
    state.phase === 'long-break' ? -1 : completedDots;

  const hasTotals =
    state.totalWorkMs > 0 ||
    state.totalBreakMs > 0 ||
    state.completedWorkCount > 0 ||
    state.completedShortBreakCount > 0 ||
    state.completedLongBreakCount > 0;

  const phaseSubtitle = getPhaseSubtitle(state.phase, isPaused, locale);

  return (
    <section
      aria-label={t(locale, 'pomodoro.sectionAria')}
      className="md-animate-page md-center-stage"
    >
      {/* Seamless Phase Indicator / Switcher */}
      <div
        role="group"
        aria-label={t(locale, 'pomodoro.phasesAria')}
        className="md-pomo-tabs"
      >
        {PHASE_ITEMS.map((item) => {
          const isActive = state.phase === item.phase;
          const isDisabled =
            item.phase === 'long-break' && !config.longBreakEnabled;
          const isUpcoming = !isActive && item.phase === upcomingPhase;
          const label = t(locale, item.labelKey);

          return (
            <button
              key={item.phase}
              type="button"
              disabled={isDisabled || (!isActive && !isUpcoming)}
              data-active={isActive ? 'true' : 'false'}
              data-tone={item.tone}
              aria-current={isActive ? 'step' : undefined}
              title={
                isUpcoming
                  ? t(locale, 'pomodoro.switchToPhase', { phase: label })
                  : isActive
                    ? t(locale, 'pomodoro.currentPhase', { phase: label })
                    : undefined
              }
              onClick={() => {
                if (isUpcoming) {
                  controller.nextPhase();
                }
              }}
              className="md-pomo-tab"
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Stage-Scale Circular Progress Ring directly on surface */}
      <CircularProgress
        progress={snapshot.progress}
        strokeWidth={10}
        tone={phaseTone}
        ariaLabel={t(locale, 'pomodoro.progressAria', { phase: phaseSubtitle })}
      >
        <span
          role="timer"
          aria-live="off"
          className={`md-ring-digits md-tabular-nums ${hours > 0 ? 'md-ring-digits--has-hours' : ''} ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
        >
          {countdownText}
        </span>

        <span className="md-ring-sub">{phaseSubtitle}</span>

        <div
          className="md-pomo-dots"
          data-tone={phaseTone}
          aria-label={t(locale, 'pomodoro.cycleAria', {
            current: Math.min(completedDots + 1, totalDots),
            total: totalDots,
          })}
        >
          {Array.from({ length: totalDots }, (_, idx) => {
            const isCurrent = idx === currentDotIndex;
            const isDone = idx < completedDots;
            return (
              <span
                key={idx}
                className={`md-pomo-dot ${
                  isCurrent
                    ? 'md-pomo-dot--current'
                    : isDone
                      ? 'md-pomo-dot--done'
                      : ''
                }`}
              />
            );
          })}
        </div>
      </CircularProgress>

      {/* Hero Controls Row + Full-Width Customize Button Underneath (hidden while running) */}
      <div className="inline-flex flex-col items-stretch gap-3">
        <div className="md-controls-row md-controls-row--nowrap">
          <Button
            variant="surface"
            size="circle"
            aria-label={t(locale, 'pomodoro.resetPhaseAria')}
            title={t(locale, 'pomodoro.resetPhaseTitle')}
            disabled={state.status === 'idle'}
            leadingIcon={<ResetIcon size={22} />}
            onClick={() => {
              controller.resetPhase();
            }}
          />

          <Button
            variant="hero"
            running={isRunning}
            leadingIcon={
              isRunning ? <PauseIcon size={24} /> : <PlayIcon size={24} />
            }
            onClick={() => {
              controller.toggleStartPause();
            }}
          >
            {isRunning
              ? t(locale, 'common.pause')
              : isPaused
                ? t(locale, 'common.resume')
                : t(locale, 'common.start')}
          </Button>

          <Button
            variant="tonal"
            size="circle"
            aria-label={t(locale, 'pomodoro.skipPhaseAria')}
            title={t(locale, 'pomodoro.nextPhaseTitle')}
            leadingIcon={<SkipNextIcon size={22} />}
            onClick={() => {
              controller.nextPhase();
            }}
          />
        </div>

        {!isRunning && (
          <Button
            variant="surface"
            size="lg"
            fullWidth
            data-hotkey-enter-ignore="true"
            leadingIcon={<SlidersIcon size={19} />}
            onClick={() => {
              setIntervalsOpen(true);
            }}
          >
            {t(locale, 'pomodoro.customize')}
          </Button>
        )}
      </div>

      {/* Compact Session Totals Meta Cards */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="md-meta-card md-tabular-nums">
          <span>{t(locale, 'pomodoro.meta.work')}</span>
          <strong>{formatDurationHms(state.totalWorkMs)}</strong>
        </div>

        <div className="md-meta-card md-tabular-nums">
          <span>{t(locale, 'pomodoro.meta.break')}</span>
          <strong>{formatDurationHms(state.totalBreakMs)}</strong>
        </div>

        <div className="md-meta-card md-tabular-nums">
          <span>{t(locale, 'pomodoro.meta.cycles')}</span>
          <strong>{state.completedWorkCount}</strong>
        </div>

        {hasTotals && (
          <button
            type="button"
            data-hotkey-enter-ignore="true"
            onClick={() => {
              controller.resetAll();
            }}
            className="md-preset-chip"
          >
            {t(locale, 'pomodoro.resetTotals')}
          </button>
        )}
      </div>

      {intervalsOpen && (
        <Suspense fallback={null}>
          <LazyPomodoroIntervalsWindow
            open
            onClose={() => {
              setIntervalsOpen(false);
            }}
            config={config}
            barrelsActive={snapshot.barrelsActive}
            locale={locale}
            onUpdateConfig={(patch) => {
              controller.updateConfig(patch);
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
