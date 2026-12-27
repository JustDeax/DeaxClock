import type { DurationMs, TimeProvider, TimestampMs } from '../time';

export class FakeTimeProvider implements TimeProvider {
  private currentMs: TimestampMs;
  private localTimeZone: string;

  public constructor(
    initialMs: TimestampMs,
    localTimeZone: string = 'UTC',
  ) {
    this.currentMs = initialMs;
    this.localTimeZone = localTimeZone;
  }

  public now(): TimestampMs {
    return this.currentMs;
  }

  public getLocalTimeZone(): string {
    return this.localTimeZone;
  }

  public advanceBy(deltaMs: DurationMs): TimestampMs {
    this.currentMs += deltaMs;
    return this.currentMs;
  }

  public setNow(nextMs: TimestampMs): void {
    this.currentMs = nextMs;
  }

  public setTimeZone(timeZone: string): void {
    this.localTimeZone = timeZone;
  }
}
