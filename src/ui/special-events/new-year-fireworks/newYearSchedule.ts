export const NEW_YEAR_PREVIEW_EVENT = 'deax-clock:preview-new-year';

export type NewYearFireworksPhase =
  | 'idle'
  | 'standby'
  | 'climax'
  | 'intense'
  | 'ambient';

export interface NewYearScheduleSnapshot {
  readonly active: boolean;
  readonly standby: boolean;
  readonly phase: NewYearFireworksPhase;
  readonly elapsedSinceMidnightSec: number | null;
  readonly minLaunchIntervalSec: number;
  readonly maxLaunchIntervalSec: number;
  readonly maxConcurrentRockets: number;
  readonly volleyChance: number;
  readonly nextPollMs: number;
}

interface CalendarDateParts {
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

export const IDLE_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze({
  active: false,
  standby: false,
  phase: 'idle',
  elapsedSinceMidnightSec: null,
  minLaunchIntervalSec: 0,
  maxLaunchIntervalSec: 0,
  maxConcurrentRockets: 0,
  volleyChance: 0,
  nextPollMs: 60_000,
});

const NEAR_WINDOW_IDLE_SCHEDULE: NewYearScheduleSnapshot = Object.freeze({
  active: false,
  standby: false,
  phase: 'idle',
  elapsedSinceMidnightSec: null,
  minLaunchIntervalSec: 0,
  maxLaunchIntervalSec: 0,
  maxConcurrentRockets: 0,
  volleyChance: 0,
  nextPollMs: 1_500,
});

const APPROACHING_MIDNIGHT_IDLE_SCHEDULE: NewYearScheduleSnapshot =
  Object.freeze({
    active: false,
    standby: false,
    phase: 'idle',
    elapsedSinceMidnightSec: null,
    minLaunchIntervalSec: 0,
    maxLaunchIntervalSec: 0,
    maxConcurrentRockets: 0,
    volleyChance: 0,
    nextPollMs: 250,
  });

export const STANDBY_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze(
  {
    active: false,
    standby: true,
    phase: 'standby',
    elapsedSinceMidnightSec: null,
    minLaunchIntervalSec: 0,
    maxLaunchIntervalSec: 0,
    maxConcurrentRockets: 0,
    volleyChance: 0,
    nextPollMs: 40,
  },
);

export const CLIMAX_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze({
  active: true,
  standby: false,
  phase: 'climax',
  elapsedSinceMidnightSec: 0,
  minLaunchIntervalSec: 0.16,
  maxLaunchIntervalSec: 0.28,
  maxConcurrentRockets: 12,
  volleyChance: 0.92,
  nextPollMs: 80,
});

export const INTENSE_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze(
  {
    active: true,
    standby: false,
    phase: 'intense',
    elapsedSinceMidnightSec: 3.0,
    minLaunchIntervalSec: 0.3,
    maxLaunchIntervalSec: 0.58,
    maxConcurrentRockets: 9,
    volleyChance: 0.75,
    nextPollMs: 200,
  },
);

export const AMBIENT_NEW_YEAR_SCHEDULE: NewYearScheduleSnapshot = Object.freeze(
  {
    active: true,
    standby: false,
    phase: 'ambient',
    elapsedSinceMidnightSec: 18.0,
    minLaunchIntervalSec: 1.7,
    maxLaunchIntervalSec: 3.2,
    maxConcurrentRockets: 3,
    volleyChance: 0.18,
    nextPollMs: 500,
  },
);

const CLIMAX_END_SEC = 3.0;
const INTENSE_END_SEC = 18.0;
const AMBIENT_END_SEC = 300;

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
    second: 'numeric',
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
    second: date.getSeconds(),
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
    let second = Number.NaN;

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
      } else if (part.type === 'second') {
        second = Number.parseInt(part.value, 10);
      }
    }

    if (
      !Number.isFinite(month) ||
      !Number.isFinite(day) ||
      !Number.isFinite(hour) ||
      !Number.isFinite(minute) ||
      !Number.isFinite(second)
    ) {
      return extractLocalDateParts(nowMs);
    }

    return {
      month,
      day,
      hour: hour === 24 ? 0 : hour,
      minute,
      second,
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

  const { month, day, hour, minute, second } = extractDateParts(
    nowMs,
    timeZone,
  );

  if (month === 12 && day === 31) {
    if (hour === 23 && minute === 59 && second >= 55) {
      return STANDBY_NEW_YEAR_SCHEDULE;
    }
    if (hour === 23 && minute >= 58) {
      return APPROACHING_MIDNIGHT_IDLE_SCHEDULE;
    }
    if (hour === 23 && minute >= 55) {
      return NEAR_WINDOW_IDLE_SCHEDULE;
    }
    return IDLE_NEW_YEAR_SCHEDULE;
  }

  if (month === 1 && day === 1 && hour === 0 && minute < 5) {
    const ms = ((Math.trunc(nowMs) % 1000) + 1000) % 1000;
    const elapsedSec = minute * 60 + second + ms / 1000;

    if (elapsedSec < CLIMAX_END_SEC) {
      return {
        ...CLIMAX_NEW_YEAR_SCHEDULE,
        elapsedSinceMidnightSec: elapsedSec,
      };
    }

    if (elapsedSec < INTENSE_END_SEC) {
      return {
        ...INTENSE_NEW_YEAR_SCHEDULE,
        elapsedSinceMidnightSec: elapsedSec,
      };
    }

    if (elapsedSec < AMBIENT_END_SEC) {
      return {
        ...AMBIENT_NEW_YEAR_SCHEDULE,
        elapsedSinceMidnightSec: elapsedSec,
      };
    }
  }

  return IDLE_NEW_YEAR_SCHEDULE;
}
