import {
  isNonEmptyString,
  isPlainObject,
  type TimeProvider,
  type TimestampMs,
} from '../../domain';

const DEFAULT_TIME_API_ENDPOINT =
  'https://timeapi.io/api/time/current/zone?timeZone=UTC';
const DEFAULT_SYNC_TIMEOUT_MS = 3_000;
const DEFAULT_MAX_ACCEPTED_OFFSET_MS = 12 * 60 * 60 * 1_000;
const MIN_VALID_EPOCH_MS = Date.UTC(2020, 0, 1);

export interface SystemTimeProviderOptions {
  readonly fetchFn?: typeof fetch;
  readonly clockNow?: () => TimestampMs;
  readonly endpointUrl?: string;
  readonly timeoutMs?: number;
  readonly maxAcceptedOffsetMs?: number;
}

function parseUtcDateString(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const hasZoneSuffix = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const isoCandidate = hasZoneSuffix ? trimmed : `${trimmed}Z`;
  const parsed = Date.parse(isoCandidate);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractServerUtcMs(payload: unknown): number | null {
  if (!isPlainObject(payload)) {
    return null;
  }

  const utcMs = payload['utcMs'];
  if (typeof utcMs === 'number' && Number.isFinite(utcMs)) {
    return utcMs;
  }

  const unixtime = payload['unixtime'];
  if (typeof unixtime === 'number' && Number.isFinite(unixtime)) {
    return unixtime * 1_000;
  }

  const stringFields = ['utc_datetime', 'dateTime', 'datetime'] as const;
  for (const field of stringFields) {
    const value = payload[field];
    if (isNonEmptyString(value)) {
      const parsed = parseUtcDateString(value);
      if (parsed !== null) {
        return parsed;
      }
    }
  }

  return null;
}

export class SystemTimeProvider implements TimeProvider {
  private readonly fetchFn: typeof fetch | null;
  private readonly clockNow: () => TimestampMs;
  private readonly endpointUrl: string;
  private readonly timeoutMs: number;
  private readonly maxAcceptedOffsetMs: number;
  private offsetMs = 0;

  public constructor(options: SystemTimeProviderOptions = {}) {
    this.fetchFn =
      options.fetchFn ??
      (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.clockNow = options.clockNow ?? (() => Date.now());
    this.endpointUrl = options.endpointUrl ?? DEFAULT_TIME_API_ENDPOINT;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_SYNC_TIMEOUT_MS;
    this.maxAcceptedOffsetMs =
      options.maxAcceptedOffsetMs ?? DEFAULT_MAX_ACCEPTED_OFFSET_MS;
  }

  public now(): TimestampMs {
    return Math.round(this.clockNow() + this.offsetMs);
  }

  public getOffsetMs(): number {
    return this.offsetMs;
  }

  public getLocalTimeZone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch (error: unknown) {
      console.warn(
        'Unable to resolve local time zone, falling back to UTC.',
        error,
      );
      return 'UTC';
    }
  }

  public async syncUtcOffset(): Promise<void> {
    if (this.fetchFn === null) {
      this.offsetMs = 0;
      return;
    }

    const controller = new AbortController();
    const timeoutHandle = globalThis.setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);

    try {
      const t0 = this.clockNow();
      const response = await this.fetchFn(this.endpointUrl, {
        signal: controller.signal,
        cache: 'no-store',
      });
      const t1 = this.clockNow();

      if (!response.ok) {
        this.offsetMs = 0;
        return;
      }

      const rttMs = Math.max(0, t1 - t0);
      if (rttMs > this.timeoutMs) {
        this.offsetMs = 0;
        return;
      }

      let serverUtcMs: number | null = null;
      try {
        const json: unknown = await response.json();
        serverUtcMs = extractServerUtcMs(json);
      } catch (jsonError: unknown) {
        console.warn('UTC sync JSON parsing failed:', jsonError);
      }

      if (serverUtcMs === null && typeof response.headers?.get === 'function') {
        const dateHeader = response.headers.get('date');
        if (dateHeader !== null) {
          const parsedHeader = Date.parse(dateHeader);
          if (Number.isFinite(parsedHeader)) {
            serverUtcMs = parsedHeader;
          }
        }
      }

      if (
        serverUtcMs === null ||
        !Number.isFinite(serverUtcMs) ||
        serverUtcMs < MIN_VALID_EPOCH_MS
      ) {
        this.offsetMs = 0;
        return;
      }

      const estimatedNowAtReceive = serverUtcMs + rttMs / 2;
      const computedOffset = Math.round(estimatedNowAtReceive - t1);

      if (
        !Number.isFinite(computedOffset) ||
        Math.abs(computedOffset) > this.maxAcceptedOffsetMs
      ) {
        this.offsetMs = 0;
        return;
      }

      this.offsetMs = computedOffset;
    } catch (error: unknown) {
      console.warn('Optional UTC offset sync failed; using local clock:', error);
      this.offsetMs = 0;
    } finally {
      globalThis.clearTimeout(timeoutHandle);
    }
  }
}
