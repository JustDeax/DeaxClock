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
  Card,
  Chip,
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
        const height = bucket.totalDurationMs > 0 ? Math.max(6, ratio * 92) : 3;
        const x = index * (barWidth + barGap);
        const y = viewHeight - height;
        return (
          <g key={bucket.dateKey}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={height}
              rx={Math.min(6, barWidth / 2)}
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
  const viewHeight = 76;
  const barGap = 4;
  const barWidth = (viewWidth - barGap * 23) / 24;

  return (
    <div className="flex flex-col gap-1.5">
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="h-20 w-full overflow-visible"
        role="img"
        aria-label="24-hour activity distribution chart"
      >
        {buckets.map((bucket) => {
          const ratio = bucket.totalDurationMs / maxDuration;
          const height =
            bucket.totalDurationMs > 0 ? Math.max(5, ratio * 64) : 3;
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
              rx={Math.min(5, barWidth / 2)}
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
      subtitle="Local focus analytics stored privately in IndexedDB"
      size="lg"
      footer={
        <>
          {sessions.length > 0 &&
            (confirmClear ? (
              <div className="flex items-center gap-2 mr-auto">
                <Button
                  variant="filled"
                  size="sm"
                  onClick={() => {
                    void controller.clearAll();
                    setConfirmClear(false);
                  }}
                >
                  Confirm Clear All
                </Button>
                <Button
                  variant="text"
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
                variant="text"
                size="sm"
                onClick={() => {
                  setConfirmClear(true);
                }}
                className="mr-auto"
              >
                Clear History
              </Button>
            ))}

          <Button variant="tonal" size="md" onClick={handleClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Range Switcher */}
        <SegmentedButton
          ariaLabel="Statistics time range"
          options={RANGE_OPTIONS}
          value={view.range}
          onChange={(range) => {
            controller.setRange(range);
          }}
          fullWidth
        />

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card variant="filled" padding="sm" className="flex flex-col gap-1">
            <span
              className="md-label-small uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Focus Time
            </span>
            <span className="md-title-large md-tabular-nums">
              {formatDurationHms(summary.focusDurationMs)}
            </span>
          </Card>

          <Card variant="filled" padding="sm" className="flex flex-col gap-1">
            <span
              className="md-label-small uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Sessions
            </span>
            <span className="md-title-large md-tabular-nums">
              {summary.sessionCount}
            </span>
          </Card>

          <Card variant="filled" padding="sm" className="flex flex-col gap-1">
            <span
              className="md-label-small uppercase inline-flex items-center gap-1"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              <FlameIcon size={13} />
              Streak
            </span>
            <span className="md-title-large md-tabular-nums">
              {summary.streaks.currentStreakDays}d
            </span>
            <span
              className="md-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Best {summary.streaks.longestStreakDays}d
            </span>
          </Card>

          <Card variant="filled" padding="sm" className="flex flex-col gap-1">
            <span
              className="md-label-small uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Peak Hour
            </span>
            <span className="md-title-large md-tabular-nums">
              {formatPeakHour(summary.peakHour)}
            </span>
          </Card>
        </div>

        {summary.sessionCount === 0 && sessions.length === 0 ? (
          <Card
            variant="filled"
            padding="lg"
            className="flex flex-col items-center gap-3 py-10 text-center"
          >
            <span
              className="flex h-14 w-14 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--md-sys-color-primary-container)',
                color: 'var(--md-sys-color-on-primary-container)',
              }}
            >
              <StatsIcon size={26} />
            </span>
            <h3 className="md-title-large m-0">No sessions recorded yet</h3>
            <p
              className="md-body-medium m-0 max-w-sm"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Complete a Pomodoro cycle, countdown Timer, or reset a Stopwatch run to start building your local statistics.
            </p>
          </Card>
        ) : (
          <>
            {/* Source Breakdown */}
            <Card variant="filled" padding="md" className="flex flex-col gap-3">
              <h3 className="md-title-small m-0">By Source</h3>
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
                    <div className="flex items-center justify-between md-body-small">
                      <span className="font-semibold">
                        {SOURCE_LABELS[source]} ({item.sessionCount})
                      </span>
                      <span className="md-tabular-nums">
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
                            'width var(--md-sys-motion-duration-medium1) var(--md-sys-motion-easing-emphasized)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </Card>

            {/* Pure SVG Daily & Hourly Charts */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card variant="outlined" padding="md" className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="md-title-small m-0">Daily Activity</h3>
                  <Chip>{summary.dailyDistribution.length}d</Chip>
                </div>
                <DailyBarChart buckets={summary.dailyDistribution} />
              </Card>

              <Card variant="outlined" padding="md" className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="md-title-small m-0">Hourly Distribution</h3>
                  <Chip variant="primary">
                    Peak {formatPeakHour(summary.peakHour)}
                  </Chip>
                </div>
                <HourlySparkChart
                  buckets={summary.hourlyDistribution}
                  peakHour={summary.peakHour}
                />
              </Card>
            </div>

            {/* Recent Sessions */}
            {recentSessions.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="md-title-small m-0">Recent Sessions</h3>
                <div className="flex flex-col gap-2">
                  {recentSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5"
                      style={{
                        backgroundColor: 'var(--md-sys-color-surface-container)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="md-title-small truncate">
                          {sessionSubtitle(session)}
                        </div>
                        <div
                          className="md-body-small"
                          style={{
                            color: 'var(--md-sys-color-on-surface-variant)',
                          }}
                        >
                          {new Date(session.endedAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="md-label-large md-tabular-nums">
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
              </div>
            )}
          </>
        )}
      </div>
    </ModalWindow>
  );
}
