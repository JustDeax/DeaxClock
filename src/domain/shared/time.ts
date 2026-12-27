export type TimestampMs = number;
export type DurationMs = number;

export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export interface TimeProvider {
  now(): TimestampMs;
  getLocalTimeZone(): string;
}

export interface DurationParts {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly milliseconds: number;
}

export function clampInteger(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  const rounded = Math.trunc(value);
  if (rounded < min) {
    return min;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

export function padTwoDigits(value: number): string {
  const safe = Math.max(0, Math.trunc(value));
  return safe < 10 ? `0${safe}` : String(safe);
}

export function splitDurationMs(durationMs: DurationMs): DurationParts {
  const safeMs = Math.max(0, Math.trunc(durationMs));
  const totalSeconds = Math.floor(safeMs / MS_PER_SECOND);
  const milliseconds = safeMs % MS_PER_SECOND;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds, milliseconds };
}

export function durationPartsToMs(parts: {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds?: number;
}): DurationMs {
  const hours = Math.max(0, Math.trunc(parts.hours));
  const minutes = Math.max(0, Math.trunc(parts.minutes));
  const seconds = Math.max(0, Math.trunc(parts.seconds ?? 0));
  return hours * MS_PER_HOUR + minutes * MS_PER_MINUTE + seconds * MS_PER_SECOND;
}

export function formatDurationHms(durationMs: DurationMs): string {
  const { hours, minutes, seconds } = splitDurationMs(durationMs);
  return `${padTwoDigits(hours)}:${padTwoDigits(minutes)}:${padTwoDigits(seconds)}`;
}
