import { memo, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  formatStopwatchTime,
  t,
  type AppLocale,
  type DurationMs,
  type StopwatchController,
  type StopwatchLap,
} from '../../application';
import {
  Button,
  FlagIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
} from '../../ui';

export interface StopwatchPageProps {
  readonly controller: StopwatchController;
  readonly locale: AppLocale;
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function formatLapTime(ms: DurationMs): string {
  const parts = formatStopwatchTime(ms);
  const main = parts.showsHours
    ? `${padTwo(parts.hours)}:${padTwo(parts.minutes)}:${padTwo(parts.seconds)}`
    : `${padTwo(parts.minutes)}:${padTwo(parts.seconds)}`;
  return `${main}.${padTwo(parts.centiseconds)}`;
}

interface RecordedLapsListProps {
  readonly laps: readonly StopwatchLap[];
}

const RecordedLapsList = memo(function RecordedLapsList({
  laps,
}: RecordedLapsListProps) {
  const reversedLaps = useMemo(() => [...laps].reverse(), [laps]);

  const lapExtremes = useMemo(() => {
    if (laps.length < 2) {
      return { minDelta: null, maxDelta: null };
    }
    let minDelta = Number.POSITIVE_INFINITY;
    let maxDelta = Number.NEGATIVE_INFINITY;
    for (const lap of laps) {
      if (lap.deltaMs < minDelta) {
        minDelta = lap.deltaMs;
      }
      if (lap.deltaMs > maxDelta) {
        maxDelta = lap.deltaMs;
      }
    }
    if (minDelta === maxDelta) {
      return { minDelta: null, maxDelta: null };
    }
    return { minDelta, maxDelta };
  }, [laps]);

  return (
    <>
      {reversedLaps.map((lap) => {
        const isFastest =
          lapExtremes.minDelta !== null && lap.deltaMs === lapExtremes.minDelta;
        const isSlowest =
          lapExtremes.maxDelta !== null && lap.deltaMs === lapExtremes.maxDelta;
        const toneClass = isFastest
          ? 'md-lap-row--fastest'
          : isSlowest
            ? 'md-lap-row--slowest'
            : '';

        return (
          <div key={lap.index} className={`md-lap-row ${toneClass}`}>
            <span>#{lap.index}</span>
            <span>+{formatLapTime(lap.deltaMs)}</span>
            <span>{formatLapTime(lap.totalElapsedMs)}</span>
          </div>
        );
      })}
    </>
  );
});

export function StopwatchPage({ controller, locale }: StopwatchPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );

  useEffect(() => controller.acquireHighFrequency(), [controller]);

  const { state, snapshot } = view;
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';
  const isIdle = state.status === 'idle';
  const canLap =
    isRunning || (isPaused && (snapshot.currentLap?.deltaMs ?? 0) > 0);
  const canReset = !isIdle;

  const { showsHours, hours, minutes, seconds, centiseconds } =
    snapshot.formatted;
  const mainReadout = showsHours
    ? `${padTwo(hours)}:${padTwo(minutes)}:${padTwo(seconds)}`
    : `${padTwo(minutes)}:${padTwo(seconds)}`;
  const centiReadout = `.${padTwo(centiseconds)}`;

  const hasLapsPanel = state.laps.length > 0 && snapshot.currentLap !== null;

  return (
    <section
      aria-label={t(locale, 'stopwatch.sectionAria')}
      className={`md-animate-page md-center-stage ${
        hasLapsPanel ? 'md-center-stage--top' : ''
      }`}
    >
      {/* Giant Stopwatch Readout directly on surface */}
      <div
        role="timer"
        aria-live="off"
        aria-label={t(locale, 'stopwatch.elapsedAria')}
        className={`md-sw-display md-tabular-nums ${snapshot.isBlinking ? 'md-animate-pause-blink' : ''}`}
      >
        <span
          className={`md-sw-main ${showsHours ? 'md-sw-main--has-hours' : ''}`}
        >
          {mainReadout}
        </span>
        <span className="md-sw-ms">{centiReadout}</span>
      </div>

      {/* Hero Controls Row: Reset | Morphing Start/Pause | Lap */}
      <div className="md-controls-row">
        <Button
          variant="surface"
          size="circle"
          aria-label={t(locale, 'stopwatch.resetAria')}
          title={t(locale, 'common.reset')}
          disabled={!canReset}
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
          aria-label={t(locale, 'stopwatch.recordLapAria')}
          title={t(locale, 'stopwatch.lapTitle')}
          disabled={!canLap}
          leadingIcon={<FlagIcon size={22} />}
          onClick={() => {
            controller.lap();
          }}
        />
      </div>

      {/* Compact Laps Panel (only once at least one lap is recorded) */}
      {hasLapsPanel && snapshot.currentLap !== null && (
        <div
          aria-label={t(locale, 'stopwatch.recordedLapsAria')}
          className="md-laps-panel md-tabular-nums"
        >
          <div className="md-laps-head">
            <span>{t(locale, 'stopwatch.col.lap')}</span>
            <span>{t(locale, 'stopwatch.col.split')}</span>
            <span>{t(locale, 'stopwatch.col.total')}</span>
          </div>

          {/* Live Current Lap */}
          <div className="md-lap-row md-lap-row--current">
            <span style={{ color: 'var(--md-sys-color-primary)' }}>
              #{snapshot.currentLap.index}
            </span>
            <span
              className={snapshot.isBlinking ? 'md-animate-pause-blink' : ''}
            >
              +{formatLapTime(snapshot.currentLap.deltaMs)}
            </span>
            <span
              className={snapshot.isBlinking ? 'md-animate-pause-blink' : ''}
            >
              {formatLapTime(snapshot.currentLap.totalElapsedMs)}
            </span>
          </div>

          {/* Recorded Laps (Newest First) */}
          <RecordedLapsList laps={state.laps} />
        </div>
      )}
    </section>
  );
}
