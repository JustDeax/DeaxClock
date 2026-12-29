import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  formatDurationHms,
  getIntlLocaleTag,
  localizeBuiltInTimerLabel,
  t,
  type ActivitySessionRecord,
  type AppLocale,
  type DailyBucket,
  type HourlyBucket,
  type SessionSource,
  type StatisticsController,
  type StatisticsRange,
  type TranslationKey,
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
  readonly locale: AppLocale;
}

const SOURCE_LABEL_KEYS: Readonly<Record<SessionSource, TranslationKey>> = {
  pomodoro: 'nav.pomodoro',
  timer: 'nav.timer',
  stopwatch: 'nav.stopwatch',
};

function formatPeakHour(hour: number | null): string {
  if (hour === null) {
    return '—';
  }
  const padded = hour < 10 ? `0${hour}` : String(hour);
  return `${padded}:00`;
}

function DailyBarChart({
  buckets,
  locale,
}: {
  readonly buckets: readonly DailyBucket[];
  readonly locale: AppLocale;
}) {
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
      aria-label={t(locale, 'stats.dailyChartAria')}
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
                {t(locale, 'stats.chartTooltip', {
                  label: bucket.dateKey,
                  duration: formatDurationHms(bucket.totalDurationMs),
                  count: bucket.sessionCount,
                })}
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
  locale,
}: {
  readonly buckets: readonly HourlyBucket[];
  readonly peakHour: number | null;
  readonly locale: AppLocale;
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
        aria-label={t(locale, 'stats.hourlyChartAria')}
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
                {t(locale, 'stats.chartTooltip', {
                  label: formatPeakHour(bucket.hour),
                  duration: formatDurationHms(bucket.totalDurationMs),
                  count: bucket.sessionCount,
                })}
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

function sessionSubtitle(
  session: ActivitySessionRecord,
  locale: AppLocale,
): string {
  const parts: string[] = [t(locale, SOURCE_LABEL_KEYS[session.source])];
  if (session.kind === 'pomodoro-break') {
    parts.push(t(locale, 'pomodoro.phase.shortBreakShort'));
  } else if (session.kind === 'pomodoro-work') {
    parts.push(t(locale, 'pomodoro.phase.work'));
  }
  if (session.label !== undefined) {
    const label =
      session.source === 'timer'
        ? (localizeBuiltInTimerLabel(locale, session.label) ?? session.label)
        : session.label;
    parts.push(label);
  }
  return parts.join(' · ');
}

export function StatisticsWindow({
  open,
  onClose,
  controller,
  locale,
}: StatisticsWindowProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [confirmClear, setConfirmClear] = useState(false);

  const rangeOptions = useMemo(
    (): readonly {
      readonly value: StatisticsRange;
      readonly label: string;
    }[] => [
      { value: 'day', label: t(locale, 'stats.range.day') },
      { value: 'week', label: t(locale, 'stats.range.week') },
      { value: 'month', label: t(locale, 'stats.range.month') },
      { value: 'all', label: t(locale, 'stats.range.all') },
    ],
    [locale],
  );

  const { summary, sessions } = view;
  const recentSessions = useMemo(
    () => [...sessions].reverse().slice(0, 12),
    [sessions],
  );

  const intlLocale = getIntlLocaleTag(locale);
  const modalTitle = t(locale, 'stats.title');

  const handleClose = (): void => {
    setConfirmClear(false);
    onClose();
  };

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title={modalTitle}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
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
                  {t(locale, 'stats.confirmClear')}
                </Button>
                <Button
                  variant="surface"
                  size="sm"
                  onClick={() => {
                    setConfirmClear(false);
                  }}
                >
                  {t(locale, 'common.cancel')}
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
                {t(locale, 'stats.clearHistory')}
              </Button>
            ))}

          <Button variant="filled" size="md" onClick={handleClose}>
            {t(locale, 'common.done')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Seamless Pill Period Switcher */}
        <SegmentedButton
          ariaLabel={t(locale, 'stats.rangeAria')}
          options={rangeOptions}
          value={view.range}
          onChange={(range) => {
            controller.setRange(range);
          }}
          fullWidth
        />

        {/* Expressive KPI Tiles */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="md-kpi-tile">
            <span className="md-kpi-label">
              {t(locale, 'stats.kpi.focusTime')}
            </span>
            <span className="md-kpi-value md-tabular-nums">
              {formatDurationHms(summary.focusDurationMs)}
            </span>
          </div>

          <div className="md-kpi-tile">
            <span className="md-kpi-label">
              {t(locale, 'stats.kpi.sessions')}
            </span>
            <span className="md-kpi-value md-tabular-nums">
              {summary.sessionCount}
            </span>
          </div>

          <div className="md-kpi-tile">
            <span className="md-kpi-label">
              <FlameIcon size={13} />
              <span>{t(locale, 'stats.kpi.streak')}</span>
            </span>
            <span className="md-kpi-value md-tabular-nums">
              {t(locale, 'stats.kpi.streakDays', {
                count: summary.streaks.currentStreakDays,
              })}
            </span>
            <span
              className="md-body-small md-tabular-nums"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              {t(locale, 'stats.kpi.bestStreak', {
                count: summary.streaks.longestStreakDays,
              })}
            </span>
          </div>

          <div className="md-kpi-tile">
            <span className="md-kpi-label">
              {t(locale, 'stats.kpi.peakHour')}
            </span>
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
              {t(locale, 'stats.emptyTitle')}
            </h3>
            <p className="md-body-medium m-0 max-w-sm">
              {t(locale, 'stats.emptyDesc')}
            </p>
          </div>
        ) : (
          <>
            {/* Borderless Tonal SVG Chart Panels */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md-stat-panel">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="md-settings-section-title">
                    {t(locale, 'stats.dailyActivity')}
                  </h3>
                  <span
                    className="md-label-medium md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    {t(locale, 'stats.daysCount', {
                      count: summary.dailyDistribution.length,
                    })}
                  </span>
                </div>
                <DailyBarChart
                  buckets={summary.dailyDistribution}
                  locale={locale}
                />
              </div>

              <div className="md-stat-panel">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="md-settings-section-title">
                    {t(locale, 'stats.hourlyDistribution')}
                  </h3>
                  <span
                    className="md-label-medium md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-primary)' }}
                  >
                    {t(locale, 'stats.peakLabel', {
                      hour: formatPeakHour(summary.peakHour),
                    })}
                  </span>
                </div>
                <HourlySparkChart
                  buckets={summary.hourlyDistribution}
                  peakHour={summary.peakHour}
                  locale={locale}
                />
              </div>
            </div>

            {/* Source Breakdown Tonal Panel */}
            <div className="md-stat-panel">
              <h3 className="md-settings-section-title">
                {t(locale, 'stats.bySource')}
              </h3>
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
                          {t(locale, SOURCE_LABEL_KEYS[source])}{' '}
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
                aria-label={t(locale, 'stats.recentSessionsAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'stats.recentSessions')}
                </h3>
                <div className="flex flex-col gap-2">
                  {recentSessions.map((session) => (
                    <div key={session.id} className="md-setting-row py-3">
                      <div className="md-setting-info">
                        <span className="md-setting-name truncate">
                          {sessionSubtitle(session, locale)}
                        </span>
                        <span className="md-setting-desc">
                          {new Date(session.endedAt).toLocaleString(intlLocale)}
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
                          label={t(locale, 'stats.deleteSessionAria')}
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
