import type { TimeProvider, TimestampMs } from '../../domain';

export class SystemTimeProvider implements TimeProvider {
  public now(): TimestampMs {
    return Date.now();
  }

  public getLocalTimeZone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch (error: unknown) {
      console.warn('Unable to resolve local time zone, falling back to UTC.', error);
      return 'UTC';
    }
  }
}
