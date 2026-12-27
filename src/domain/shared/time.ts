export type TimestampMs = number;
export type DurationMs = number;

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
  const totalSeconds = Math.floor(safeMs / 1000);
  const milliseconds = safeMs % 1000;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds, milliseconds };
}
