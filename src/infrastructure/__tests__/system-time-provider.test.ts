import { describe, expect, it, vi } from 'vitest';
import { SystemTimeProvider } from '../time/SystemTimeProvider';

describe('infrastructure/SystemTimeProvider UTC offset sync', () => {
  it('computes UTC offset accounting for RTT / 2 and applies it in now()', async () => {
    const baseUtcMs = Date.UTC(2026, 11, 28, 12, 0, 0, 0);
    // Simulate local clock running 400ms behind true UTC:
    // t0 = base - 500, server responds at true UTC = base, t1 = base - 300 (RTT = 200ms)
    // estimated true UTC at t1 = base + 100 -> offset = (base + 100) - (base - 300) = +400ms
    const ticks = [baseUtcMs - 500, baseUtcMs - 300, baseUtcMs + 1000];
    let idx = 0;
    const clockNow = (): number => {
      const value = ticks[idx] ?? baseUtcMs + 1000;
      idx += 1;
      return value;
    };

    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        dateTime: '2026-12-28T12:00:00.000',
      }),
    }));

    const provider = new SystemTimeProvider({
      fetchFn: fetchFn as unknown as typeof fetch,
      clockNow,
    });

    await provider.syncUtcOffset();

    expect(provider.getOffsetMs()).toBe(400);
    expect(provider.now()).toBe(baseUtcMs + 1400);
  });

  it('keeps offsetMs at 0 on network errors, HTTP errors, or anomalous server timestamps', async () => {
    const localMs = Date.UTC(2026, 11, 28, 12, 0, 0, 0);
    const clockNow = (): number => localMs;

    // 1. Network error
    const networkFailProvider = new SystemTimeProvider({
      fetchFn: vi.fn(async () => {
        throw new Error('Offline');
      }) as unknown as typeof fetch,
      clockNow,
    });
    await networkFailProvider.syncUtcOffset();
    expect(networkFailProvider.getOffsetMs()).toBe(0);
    expect(networkFailProvider.now()).toBe(localMs);

    // 2. HTTP 500
    const httpFailProvider = new SystemTimeProvider({
      fetchFn: vi.fn(async () => ({
        ok: false,
        status: 500,
        headers: new Headers(),
        json: async () => ({}),
      })) as unknown as typeof fetch,
      clockNow,
    });
    await httpFailProvider.syncUtcOffset();
    expect(httpFailProvider.getOffsetMs()).toBe(0);

    // 3. Anomalous timestamp (30 days off -> rejected)
    const anomalousProvider = new SystemTimeProvider({
      fetchFn: vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          utc_datetime: '2027-01-28T12:00:00Z',
        }),
      })) as unknown as typeof fetch,
      clockNow,
    });
    await anomalousProvider.syncUtcOffset();
    expect(anomalousProvider.getOffsetMs()).toBe(0);
    expect(anomalousProvider.now()).toBe(localMs);
  });
});
