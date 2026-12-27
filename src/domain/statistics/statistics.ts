import {
  MS_PER_DAY,
  err,
  isNonEmptyString,
  isNonNegativeInteger,
  isPlainObject,
  ok,
  padTwoDigits,
  type DurationMs,
  type Result,
  type TimestampMs,
  type ValidationError,
} from '../shared';
import {
  SESSION_KINDS,
  SESSION_SOURCES,
  STATISTICS_RANGES,
  type ActivitySessionRecord,
  type DailyBucket,
  type HourlyBucket,
  type SessionKind,
  type SessionSource,
  type SourceBreakdown,
  type StatisticsRange,
  type StatisticsSummary,
  type StreakSummary,
  type TagBreakdown,
} from './types';

export interface RangeWindow {
  readonly startMs: TimestampMs | null;
  readonly endMs: TimestampMs;
}

export interface StreakOptions {
  readonly includeBreaks?: boolean;
}

export function isSessionSource(value: unknown): value is SessionSource {
  return (
    typeof value === 'string' &&
    (SESSION_SOURCES as readonly string[]).includes(value)
  );
}

export function isSessionKind(value: unknown): value is SessionKind {
  return (
    typeof value === 'string' &&
    (SESSION_KINDS as readonly string[]).includes(value)
  );
}

export function isStatisticsRange(value: unknown): value is StatisticsRange {
  return (
    typeof value === 'string' &&
    (STATISTICS_RANGES as readonly string[]).includes(value)
  );
}

export function deriveSourceFromKind(kind: SessionKind): SessionSource {
  switch (kind) {
    case 'timer':
      return 'timer';
    case 'pomodoro-work':
    case 'pomodoro-break':
      return 'pomodoro';
    case 'stopwatch':
      return 'stopwatch';
  }
}

export function isFocusSession(session: ActivitySessionRecord): boolean {
  return session.kind !== 'pomodoro-break';
}

export function toLocalDateKey(timestampMs: TimestampMs): string {
  const date = new Date(timestampMs);
  const year = date.getFullYear();
  const month = padTwoDigits(date.getMonth() + 1);
  const day = padTwoDigits(date.getDate());
  return `${year}-${month}-${day}`;
}

function dateKeyToDayNumber(dateKey: string): number {
  const parts = dateKey.split('-');
  const year = Number(parts[0] ?? '1970');
  const month = Number(parts[1] ?? '1');
  const day = Number(parts[2] ?? '1');
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

export function startOfLocalDayMs(timestampMs: TimestampMs): TimestampMs {
  const date = new Date(timestampMs);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
}

export function endOfLocalDayMs(timestampMs: TimestampMs): TimestampMs {
  const date = new Date(timestampMs);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();
}

export function addLocalDaysMs(
  timestampMs: TimestampMs,
  deltaDays: number,
): TimestampMs {
  const date = new Date(timestampMs);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + deltaDays,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  ).getTime();
}

export function getStatisticsRangeWindow(
  range: StatisticsRange,
  nowMs: TimestampMs,
): RangeWindow {
  const endMs = endOfLocalDayMs(nowMs);
  switch (range) {
    case 'day':
      return { startMs: startOfLocalDayMs(nowMs), endMs };
    case 'week':
      return {
        startMs: startOfLocalDayMs(addLocalDaysMs(nowMs, -6)),
        endMs,
      };
    case 'month':
      return {
        startMs: startOfLocalDayMs(addLocalDaysMs(nowMs, -29)),
        endMs,
      };
    case 'all':
      return { startMs: null, endMs };
  }
}

export function filterSessionsByRange(
  sessions: readonly ActivitySessionRecord[],
  range: StatisticsRange,
  nowMs: TimestampMs,
): readonly ActivitySessionRecord[] {
  if (range === 'all') {
    return sessions;
  }
  const { startMs, endMs } = getStatisticsRangeWindow(range, nowMs);
  return sessions.filter((session) => {
    if (startMs !== null && session.endedAt < startMs) {
      return false;
    }
    return session.endedAt <= endMs;
  });
}

export function calculateStreaks(
  sessions: readonly ActivitySessionRecord[],
  nowMs: TimestampMs,
  options: StreakOptions = {},
): StreakSummary {
  const includeBreaks = options.includeBreaks ?? false;
  const todayKey = toLocalDateKey(nowMs);
  const todayDayNum = dateKeyToDayNumber(todayKey);

  const activeDaySet = new Map<number, string>();
  for (const session of sessions) {
    if (session.durationMs <= 0) {
      continue;
    }
    if (!includeBreaks && !isFocusSession(session)) {
      continue;
    }
    const key = toLocalDateKey(session.endedAt);
    const dayNum = dateKeyToDayNumber(key);
    if (dayNum <= todayDayNum) {
      activeDaySet.set(dayNum, key);
    }
  }

  if (activeDaySet.size === 0) {
    return {
      currentStreakDays: 0,
      longestStreakDays: 0,
      activeToday: false,
      lastActiveDateKey: null,
    };
  }

  const sortedDays = [...activeDaySet.keys()].sort((a, b) => a - b);
  let longestStreakDays = 1;
  let runningStreak = 1;

  for (let i = 1; i < sortedDays.length; i += 1) {
    const prev = sortedDays[i - 1];
    const curr = sortedDays[i];
    if (prev !== undefined && curr !== undefined && curr === prev + 1) {
      runningStreak += 1;
      if (runningStreak > longestStreakDays) {
        longestStreakDays = runningStreak;
      }
    } else {
      runningStreak = 1;
    }
  }

  const activeToday = activeDaySet.has(todayDayNum);
  const anchorDay = activeToday
    ? todayDayNum
    : activeDaySet.has(todayDayNum - 1)
      ? todayDayNum - 1
      : null;

  let currentStreakDays = 0;
  if (anchorDay !== null) {
    let cursor = anchorDay;
    while (activeDaySet.has(cursor)) {
      currentStreakDays += 1;
      cursor -= 1;
    }
  }

  const lastDayNum = sortedDays[sortedDays.length - 1];
  const lastActiveDateKey =
    lastDayNum !== undefined ? (activeDaySet.get(lastDayNum) ?? null) : null;

  return {
    currentStreakDays,
    longestStreakDays,
    activeToday,
    lastActiveDateKey,
  };
}

export function calculateHourlyDistribution(
  sessions: readonly ActivitySessionRecord[],
): readonly HourlyBucket[] {
  const durations = new Array<number>(24).fill(0);
  const counts = new Array<number>(24).fill(0);

  for (const session of sessions) {
    const hour = new Date(session.startedAt).getHours();
    if (hour >= 0 && hour < 24) {
      durations[hour] = (durations[hour] ?? 0) + session.durationMs;
      counts[hour] = (counts[hour] ?? 0) + 1;
    }
  }

  return durations.map((totalDurationMs, hour) => ({
    hour,
    totalDurationMs,
    sessionCount: counts[hour] ?? 0,
  }));
}

export function calculateDailyDistribution(
  sessions: readonly ActivitySessionRecord[],
  daysCount: number,
  nowMs: TimestampMs,
): readonly DailyBucket[] {
  const safeDaysCount = Math.max(1, Math.min(365, Math.trunc(daysCount)));
  const bucketByKey = new Map<
    string,
    {
      dateKey: string;
      dayOfWeek: number;
      totalDurationMs: DurationMs;
      focusDurationMs: DurationMs;
      breakDurationMs: DurationMs;
      sessionCount: number;
    }
  >();

  const orderedKeys: string[] = [];
  for (let offset = safeDaysCount - 1; offset >= 0; offset -= 1) {
    const dayTs = startOfLocalDayMs(addLocalDaysMs(nowMs, -offset));
    const dateKey = toLocalDateKey(dayTs);
    const dayOfWeek = new Date(dayTs).getDay();
    orderedKeys.push(dateKey);
    bucketByKey.set(dateKey, {
      dateKey,
      dayOfWeek,
      totalDurationMs: 0,
      focusDurationMs: 0,
      breakDurationMs: 0,
      sessionCount: 0,
    });
  }

  for (const session of sessions) {
    const key = toLocalDateKey(session.endedAt);
    const bucket = bucketByKey.get(key);
    if (bucket === undefined) {
      continue;
    }
    bucket.totalDurationMs += session.durationMs;
    if (isFocusSession(session)) {
      bucket.focusDurationMs += session.durationMs;
    } else {
      bucket.breakDurationMs += session.durationMs;
    }
    bucket.sessionCount += 1;
  }

  const result: DailyBucket[] = [];
  for (const key of orderedKeys) {
    const bucket = bucketByKey.get(key);
    if (bucket !== undefined) {
      result.push(bucket);
    }
  }
  return result;
}

function resolveDailyBucketCount(
  sessions: readonly ActivitySessionRecord[],
  range: StatisticsRange,
  nowMs: TimestampMs,
): number {
  switch (range) {
    case 'day':
      return 1;
    case 'week':
      return 7;
    case 'month':
      return 30;
    case 'all': {
      if (sessions.length === 0) {
        return 7;
      }
      const todayNum = dateKeyToDayNumber(toLocalDateKey(nowMs));
      let earliestNum = todayNum;
      for (const session of sessions) {
        const num = dateKeyToDayNumber(toLocalDateKey(session.endedAt));
        if (num < earliestNum) {
          earliestNum = num;
        }
      }
      return Math.max(1, Math.min(90, todayNum - earliestNum + 1));
    }
  }
}

export function aggregateStatistics(
  allSessions: readonly ActivitySessionRecord[],
  range: StatisticsRange,
  nowMs: TimestampMs,
): StatisticsSummary {
  const filtered = filterSessionsByRange(allSessions, range, nowMs);

  let totalDurationMs = 0;
  let focusDurationMs = 0;
  let breakDurationMs = 0;

  const sourceTotals: Record<
    SessionSource,
    { totalDurationMs: DurationMs; sessionCount: number }
  > = {
    pomodoro: { totalDurationMs: 0, sessionCount: 0 },
    timer: { totalDurationMs: 0, sessionCount: 0 },
    stopwatch: { totalDurationMs: 0, sessionCount: 0 },
  };

  const tagMap = new Map<
    string,
    { totalDurationMs: DurationMs; sessionCount: number }
  >();

  for (const session of filtered) {
    totalDurationMs += session.durationMs;
    if (isFocusSession(session)) {
      focusDurationMs += session.durationMs;
    } else {
      breakDurationMs += session.durationMs;
    }

    const sourceBucket = sourceTotals[session.source];
    sourceBucket.totalDurationMs += session.durationMs;
    sourceBucket.sessionCount += 1;

    if (session.tag !== undefined && session.tag.trim().length > 0) {
      const normalizedTag = session.tag.trim();
      const existing = tagMap.get(normalizedTag);
      if (existing !== undefined) {
        existing.totalDurationMs += session.durationMs;
        existing.sessionCount += 1;
      } else {
        tagMap.set(normalizedTag, {
          totalDurationMs: session.durationMs,
          sessionCount: 1,
        });
      }
    }
  }

  const bySource: Readonly<Record<SessionSource, SourceBreakdown>> = {
    pomodoro: {
      source: 'pomodoro',
      totalDurationMs: sourceTotals.pomodoro.totalDurationMs,
      sessionCount: sourceTotals.pomodoro.sessionCount,
    },
    timer: {
      source: 'timer',
      totalDurationMs: sourceTotals.timer.totalDurationMs,
      sessionCount: sourceTotals.timer.sessionCount,
    },
    stopwatch: {
      source: 'stopwatch',
      totalDurationMs: sourceTotals.stopwatch.totalDurationMs,
      sessionCount: sourceTotals.stopwatch.sessionCount,
    },
  };

  const byTag: TagBreakdown[] = [...tagMap.entries()]
    .map(([tag, data]) => ({
      tag,
      totalDurationMs: data.totalDurationMs,
      sessionCount: data.sessionCount,
    }))
    .sort((a, b) => {
      if (b.totalDurationMs !== a.totalDurationMs) {
        return b.totalDurationMs - a.totalDurationMs;
      }
      return a.tag.localeCompare(b.tag);
    });

  const hourlyDistribution = calculateHourlyDistribution(filtered);
  let peakHour: number | null = null;
  let peakDuration = 0;
  for (const bucket of hourlyDistribution) {
    if (bucket.totalDurationMs > peakDuration) {
      peakDuration = bucket.totalDurationMs;
      peakHour = bucket.hour;
    }
  }

  const daysCount = resolveDailyBucketCount(filtered, range, nowMs);
  const dailyDistribution = calculateDailyDistribution(
    filtered,
    daysCount,
    nowMs,
  );
  const streaks = calculateStreaks(allSessions, nowMs);

  return {
    range,
    totalDurationMs,
    focusDurationMs,
    breakDurationMs,
    sessionCount: filtered.length,
    averageSessionDurationMs:
      filtered.length > 0 ? Math.round(totalDurationMs / filtered.length) : 0,
    bySource,
    byTag,
    streaks,
    hourlyDistribution,
    dailyDistribution,
    peakHour,
  };
}

export function validateActivitySessionRecord(
  raw: unknown,
): Result<ActivitySessionRecord, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_SESSION_RECORD',
      message: 'Session record must be an object.',
    });
  }

  const id = raw['id'];
  const kind = raw['kind'];
  const rawSource = raw['source'];
  const startedAt = raw['startedAt'];
  const endedAt = raw['endedAt'];
  const durationMs = raw['durationMs'];
  const label = raw['label'];
  const tag = raw['tag'];

  if (!isNonEmptyString(id)) {
    return err({
      code: 'INVALID_SESSION_ID',
      message: 'Session id must be a non-empty string.',
      field: 'id',
    });
  }
  if (!isSessionKind(kind)) {
    return err({
      code: 'INVALID_SESSION_KIND',
      message: `Invalid session kind: ${String(kind)}`,
      field: 'kind',
    });
  }

  const expectedSource = deriveSourceFromKind(kind);
  if (rawSource !== undefined) {
    if (!isSessionSource(rawSource) || rawSource !== expectedSource) {
      return err({
        code: 'INVALID_SESSION_SOURCE',
        message: `Session source "${String(rawSource)}" does not match kind "${kind}".`,
        field: 'source',
      });
    }
  }

  if (!isNonNegativeInteger(startedAt)) {
    return err({
      code: 'INVALID_SESSION_STARTED_AT',
      message: 'Session startedAt must be a non-negative integer timestamp.',
      field: 'startedAt',
    });
  }
  if (!isNonNegativeInteger(endedAt) || endedAt < startedAt) {
    return err({
      code: 'INVALID_SESSION_ENDED_AT',
      message: 'Session endedAt must be an integer >= startedAt.',
      field: 'endedAt',
    });
  }
  if (!isNonNegativeInteger(durationMs)) {
    return err({
      code: 'INVALID_SESSION_DURATION',
      message: 'Session durationMs must be a non-negative integer.',
      field: 'durationMs',
    });
  }
  if (label !== undefined && typeof label !== 'string') {
    return err({
      code: 'INVALID_SESSION_LABEL',
      message: 'Session label must be a string when provided.',
      field: 'label',
    });
  }
  if (tag !== undefined && typeof tag !== 'string') {
    return err({
      code: 'INVALID_SESSION_TAG',
      message: 'Session tag must be a string when provided.',
      field: 'tag',
    });
  }

  return ok({
    id,
    source: expectedSource,
    kind,
    startedAt,
    endedAt,
    durationMs,
    ...(label !== undefined && label.trim().length > 0
      ? { label: label.trim() }
      : {}),
    ...(tag !== undefined && tag.trim().length > 0 ? { tag: tag.trim() } : {}),
  });
}
