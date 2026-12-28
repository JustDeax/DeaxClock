import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  formatDurationHms,
  type ActivitySessionRecord,
  type DailyBucket,
  type HourlyBucket,
  type SessionSource,
  type StatisticsController,
  type StatisticsRange,
} from '../../application';
import {
  Button,
  FlameIcon,
  IconButton,
  ModalWindow,
  SegmentedButton,
  StatsIcon,
  TrashIcon,
} from '../../ui';

export interface StatisticsWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly controller: StatisticsController;
}

const RANGE_OPTIONS: readonly {
  readonly value: StatisticsRange;
  readonly label: string;
}[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'all', label: 'All' },
];

const SOURCE_LABELS: Readonly<Record<SessionSource, string>> = {
  pomodoro: 'Pomodoro',
  timer: 'Timer',
  stopwatch: 'Stopwatch',
};

function formatPeakHour(hour: number | null): string {
  if (hour === null) {
    return '—';
  }
  const padded = hour < 10 ? `0${hour}` : String(hour);
  return `${padded}:00`;
}

function DailyBarChart({ buckets }: { readonly buckets: readonly DailyBucket[] }) {
  const maxDuration = Math.max(
    1,
    ...buckets.map((bucket) => bucket.totalDurationMs),
  );
  const viewWidth = 420;
  const viewHeight = 112;
  const barGap = buckets.length > 14 ? 3 : 8;
  const barWidth = Math.max(
    4,
    (viewWidth - barGap * Math.max(0, buckets.length - 1)) /
      Math.max(1, buckets.length),
  );

  return (
    <svg
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      className="h-28 w-full overflow-visible"
      role="img"
      aria-label="Daily focus duration bar chart"
    >
      {buckets.map((bucket, index) => {
        const ratio = bucket.totalDurationMs / maxDuration;
        const height = bucket.totalDurationMs > 0 ? Math.max(6, ratio * 94) : 4;
        const x = index * (barWidth + barGap);
        const y = viewHeight - height;
        return (
          <g key={bucket.dateKey}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={height}
              rx={Math.min(7, barWidth / 2)}
              className="md-chart-bar"
              fill={
                bucket.totalDurationMs > 0
                  ? 'var(--md-sys-color-primary)'
                  : 'var(--md-sys-color-surface-container-highest)'
              }
            >
              <title>
                {bucket.dateKey}: {formatDurationHms(bucket.totalDurationMs)} (
                {bucket.sessionCount} sessions)
              </title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}

function HourlySparkChart({
  buckets,
  peakHour,
}: {
  readonly buckets: readonly HourlyBucket[];
  readonly peakHour: number | null;
}) {
  const maxDuration = Math.max(
    1,
    ...buckets.map((bucket) => bucket.totalDurationMs),
  );
  const viewWidth = 420;
  const viewHeight = 84;
  const barGap = 4;
  const barWidth = (viewWidth - barGap * 23) / 24;

  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="h-[5.25rem] w-full overflow-visible"
        role="img"
        aria-label="24-hour activity distribution chart"
      >
        {buckets.map((bucket) => {
          const ratio = bucket.totalDurationMs / maxDuration;
          const height =
            bucket.totalDurationMs > 0 ? Math.max(6, ratio * 70) : 4;
          const x = bucket.hour * (barWidth + barGap);
          const y = viewHeight - height;
          const isPeak = peakHour === bucket.hour && bucket.totalDurationMs > 0;
          return (
            <rect
              key={bucket.hour}
              x={x}
              y={y}
              width={barWidth}
              height={height}
              rx={Math.min(6, barWidth / 2)}
              className="md-chart-bar"
              fill={
                isPeak
                  ? 'var(--md-sys-color-primary)'
                  : bucket.totalDurationMs > 0
                    ? 'var(--md-sys-color-tertiary)'
                    : 'var(--md-sys-color-surface-container-highest)'
              }
            >
              <title>
                {formatPeakHour(bucket.hour)}:{' '}
                {formatDurationHms(bucket.totalDurationMs)} (
                {bucket.sessionCount} sessions)
              </title>
            </rect>
          );
        })}
      </svg>
      <div
        className="flex justify-between md-label-small md-tabular-nums"
        style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
      >
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
}

function sessionSubtitle(session: ActivitySessionRecord): string {
  const parts: string[] = [SOURCE_LABELS[session.source]];
  if (session.kind === 'pomodoro-break') {
    parts.push('Break');
  } else if (session.kind === 'pomodoro-work') {
    parts.push('Work');
  }
  if (session.label !== undefined) {
    parts.push(session.label);
  }
  return parts.join(' · ');
}

export function StatisticsWindow({
  open,
  onClose,
  controller,
}: StatisticsWindowProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [confirmClear, setConfirmClear] = useState(false);

  const { summary, sessions } = view;
  const recentSessions = useMemo(
    () => [...sessions].reverse().slice(0, 12),
    [sessions],
  );

  const handleClose = (): void => {
    setConfirmClear(false);
    onClose();
  };

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title="Statistics"
      size="lg"
      footer={
        <>
          {sessions.length > 0 &&
            (confirmClear ? (
              <div className="mr-auto flex items-center gap-2">
                <Button
                  variant="filled"
                  size="sm"
                  onClick={() => {
                    void controller.clearAll();
                    setConfirmClear(false);
                  }}
                >
                  Confirm Clear
                </Button>
                <Button
                  variant="surface"
                  size="sm"
                  onClick={() => {
                    setConfirmClear(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="surface"
                size="sm"
                onClick={() => {
                  setConfirmClear(true);
                }}
                className="mr-auto"
              >
                Clear History
              </Button>
            ))}

          <Button variant="filled" size="md" onClick={handleClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Seamless Pill Period Switcher */}
        <SegmentedButton
          ariaLabel="Statistics time range"
          options={RANGE_OPTIONS}
          value={view.range}
          onChange={(range) => {
            controller.setRange(range);
          }}
          fullWidth
        />

        {/* Expressive KPI Tiles */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="md-kpi-tile">
            <span className="md-kpi-label">Focus Time</span>
            <span className="md-kpi-value md-tabular-nums">
              {formatDurationHms(summary.focusDurationMs)}
            </span>
          </div>

          <div className="md-kpi-tile">
            <span className="md-kpi-label">Sessions</span>
            <span className="md-kpi-value md-tabular-nums">
              {summary.sessionCount}
            </span>
          </div>

          <div className="md-kpi-tile">
            <span className="md-kpi-label">
              <FlameIcon size={13} />
              <span>Streak</span>
            </span>
            <span className="md-kpi-value md-tabular-nums">
              {summary.streaks.currentStreakDays}d
            </span>
            <span
              className="md-body-small md-tabular-nums"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Best {summary.streaks.longestStreakDays}d
            </span>
          </div>

          <div className="md-kpi-tile">
            <span className="md-kpi-label">Peak Hour</span>
            <span className="md-kpi-value md-tabular-nums">
              {formatPeakHour(summary.peakHour)}
            </span>
          </div>
        </div>

        {summary.sessionCount === 0 && sessions.length === 0 ? (
          <div className="md-empty-state py-12">
            <div className="md-empty-state-icon">
              <StatsIcon size={30} />
            </div>
            <h3
              className="md-title-large m-0"
              style={{ color: 'var(--md-sys-color-on-surface)' }}
            >
              No sessions recorded yet
            </h3>
            <p className="md-body-medium m-0 max-w-sm">
              Complete a Pomodoro cycle, countdown Timer, or Stopwatch run to
              build your local focus analytics.
            </p>
          </div>
        ) : (
          <>
            {/* Borderless Tonal SVG Chart Panels */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md-stat-panel">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="md-settings-section-title">
                    Daily Activity
                  </h3>
                  <span
                    className="md-label-medium md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    {summary.dailyDistribution.length}d
                  </span>
                </div>
                <DailyBarChart buckets={summary.dailyDistribution} />
              </div>

              <div className="md-stat-panel">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="md-settings-section-title">
                    Hourly Distribution
                  </h3>
                  <span
                    className="md-label-medium md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-primary)' }}
                  >
                    Peak {formatPeakHour(summary.peakHour)}
                  </span>
                </div>
                <HourlySparkChart
                  buckets={summary.hourlyDistribution}
                  peakHour={summary.peakHour}
                />
              </div>
            </div>

            {/* Source Breakdown Tonal Panel */}
            <div className="md-stat-panel">
              <h3 className="md-settings-section-title">By Source</h3>
              <div className="flex flex-col gap-3">
                {(['pomodoro', 'timer', 'stopwatch'] as const).map((source) => {
                  const item = summary.bySource[source];
                  const pct =
                    summary.totalDurationMs > 0
                      ? Math.round(
                          (item.totalDurationMs / summary.totalDurationMs) * 100,
                        )
                      : 0;
                  return (
                    <div key={source} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold">
                          {SOURCE_LABELS[source]}{' '}
                          <span
                            className="font-normal"
                            style={{
                              color: 'var(--md-sys-color-on-surface-variant)',
                            }}
                          >
                            ({item.sessionCount})
                          </span>
                        </span>
                        <span
                          className="md-tabular-nums font-semibold"
                          style={{
                            color: 'var(--md-sys-color-on-surface-variant)',
                          }}
                        >
                          {formatDurationHms(item.totalDurationMs)} · {pct}%
                        </span>
                      </div>
                      <div
                        className="h-2.5 w-full overflow-hidden rounded-full"
                        style={{
                          backgroundColor:
                            'var(--md-sys-color-surface-container-highest)',
                        }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: 'var(--md-sys-color-primary)',
                            transition:
                              'width var(--md-sys-motion-duration-medium1) var(--md-sys-motion-easing-expressive)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Sessions */}
            {recentSessions.length > 0 && (
              <section
                className="md-settings-section"
                aria-label="Recent sessions"
              >
                <h3 className="md-settings-section-title">Recent Sessions</h3>
                <div className="flex flex-col gap-2">
                  {recentSessions.map((session) => (
                    <div key={session.id} className="md-setting-row py-3">
                      <div className="md-setting-info">
                        <span className="md-setting-name truncate">
                          {sessionSubtitle(session)}
                        </span>
                        <span className="md-setting-desc">
                          {new Date(session.endedAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className="md-tabular-nums text-sm font-extrabold"
                          style={{
                            fontFamily: 'var(--md-sys-typescale-font-brand)',
                          }}
                        >
                          {formatDurationHms(session.durationMs)}
                        </span>
                        <IconButton
                          icon={<TrashIcon size={16} />}
                          label="Delete session"
                          variant="standard"
                          size="sm"
                          onClick={() => {
                            void controller.deleteSession(session.id);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </ModalWindow>
  );
}
