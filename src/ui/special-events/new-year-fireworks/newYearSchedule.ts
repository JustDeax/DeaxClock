export type NewYearFireworksIntensity =
  | 'idle'
  | 'warmup'
  | 'finale'
  | 'celebration';

export interface NewYearScheduleSnapshot {
  readonly active: boolean;
  readonly intensity: NewYearFireworksIntensity;
  readonly minLaunchIntervalSec: number;
  readonly maxLaunchIntervalSec: number;
  readonly maxConcurrentRockets: number;
  readonly volleyChance: number;
}

interface CalendarDateParts {
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
}

export const IDLE_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze({
  active: false,
  intensity: 'idle',
  minLaunchIntervalSec: 0,
  maxLaunchIntervalSec: 0,
  maxConcurrentRockets: 0,
  volleyChance: 0,
});

export const WARMUP_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze({
  active: true,
  intensity: 'warmup',
  minLaunchIntervalSec: 1.3,
  maxLaunchIntervalSec: 2.6,
  maxConcurrentRockets: 3,
  volleyChance: 0.25,
});

export const FINALE_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze({
  active: true,
  intensity: 'finale',
  minLaunchIntervalSec: 0.42,
  maxLaunchIntervalSec: 1.05,
  maxConcurrentRockets: 6,
  volleyChance: 0.55,
});

export const CELEBRATION_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot =
  Object.freeze({
    active: true,
    intensity: 'celebration',
    minLaunchIntervalSec: 1.1,
    maxLaunchIntervalSec: 2.3,
    maxConcurrentRockets: 4,
    volleyChance: 0.32,
  });

const formatterCache = new Map<string, Intl.DateTimeFormat>();
const MAX_CACHED_FORMATTERS = 16;

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached !== undefined) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  });

  if (formatterCache.size >= MAX_CACHED_FORMATTERS) {
    const oldestKey = formatterCache.keys().next().value;
    if (oldestKey !== undefined) {
      formatterCache.delete(oldestKey);
    }
  }
  formatterCache.set(timeZone, formatter);
  return formatter;
}

function extractLocalDateParts(nowMs: number): CalendarDateParts {
  const date = new Date(nowMs);
  return {
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  };
}

function extractDateParts(
  nowMs: number,
  timeZone?: string,
): CalendarDateParts {
  if (timeZone === undefined || timeZone.trim().length === 0) {
    return extractLocalDateParts(nowMs);
  }

  try {
    const formatter = getDateTimeFormatter(timeZone);
    const parts = formatter.formatToParts(new Date(nowMs));

    let month = Number.NaN;
    let day = Number.NaN;
    let hour = Number.NaN;
    let minute = Number.NaN;

    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      if (part === undefined) {
        continue;
      }
      if (part.type === 'month') {
        month = Number.parseInt(part.value, 10);
      } else if (part.type === 'day') {
        day = Number.parseInt(part.value, 10);
      } else if (part.type === 'hour') {
        hour = Number.parseInt(part.value, 10);
      } else if (part.type === 'minute') {
        minute = Number.parseInt(part.value, 10);
      }
    }

    if (
      !Number.isFinite(month) ||
      !Number.isFinite(day) ||
      !Number.isFinite(hour) ||
      !Number.isFinite(minute)
    ) {
      return extractLocalDateParts(nowMs);
    }

    return {
      month,
      day,
      hour: hour === 24 ? 0 : hour,
      minute,
    };
  } catch (error: unknown) {
    void error;
    return extractLocalDateParts(nowMs);
  }
}

export function evaluateNewYearSchedule(
  nowMs: number,
  timeZone?: string,
): NewYearScheduleSnapshot {
  if (!Number.isFinite(nowMs)) {
    return IDLE_NEW_YEAR_SCHEDULE;
  }

  const { month, day, hour, minute } = extractDateParts(nowMs, timeZone);

  if (month === 12 && day === 31 && hour >= 22) {
    if (hour === 23 && minute >= 55) {
      return FINALE_NEW_YEAR_SCHEDULE;
    }
    return WARMUP_NEW_YEAR_SCHEDULE;
  }

  if (month === 1 && day === 1 && hour < 6) {
    if (hour === 0 && minute <= 20) {
      return FINALE_NEW_YEAR_SCHEDULE;
    }
    return CELEBRATION_NEW_YEAR_SCHEDULE;
  }

  return IDLE_NEW_YEAR_SCHEDULE;
}
