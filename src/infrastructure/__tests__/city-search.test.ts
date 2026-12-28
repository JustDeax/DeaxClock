import { describe, expect, it, vi } from 'vitest';
import { OpenMeteoCitySearchAdapter } from '../world-clock/OpenMeteoCitySearchAdapter';

const SAMPLE_IANA_ZONES = [
  'Asia/Tashkent',
  'Asia/Tokyo',
  'Europe/London',
  'America/New_York',
  'Etc/GMT+5',
  'Etc/UTC',
] as const;

describe('infrastructure/OpenMeteoCitySearchAdapter', () => {
  it('parses valid Open-Meteo responses, filters invalid timezones, and caches repeated queries', async () => {
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            id: 1512569,
            name: 'Tashkent',
            country: 'Uzbekistan',
            admin1: 'Toshkent Shahri',
            timezone: 'Asia/Tashkent',
          },
          {
            id: 999999,
            name: 'Mars Base',
            country: 'Solar',
            timezone: 'Mars/Olympus', // invalid IANA -> must be filtered out
          },
          {
            id: 888888,
            name: 'Missing Zone',
            country: 'Nowhere',
          },
          {
            id: 1512569, // duplicate id -> deduplicated
            name: 'Tashkent',
            country: 'Uzbekistan',
            timezone: 'Asia/Tashkent',
          },
        ],
      }),
    }));

    const adapter = new OpenMeteoCitySearchAdapter({
      fetchFn: fetchSpy as unknown as typeof fetch,
      getSupportedTimeZones: () => SAMPLE_IANA_ZONES,
    });

    const first = await adapter.searchCities('Tashkent', { language: 'en' });
    expect(first.source).toBe('online');
    expect(first.items).toHaveLength(1);
    expect(first.items[0]).toEqual({
      id: 'om-1512569',
      city: 'Tashkent',
      country: 'Toshkent Shahri, Uzbekistan',
      timeZone: 'Asia/Tashkent',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Second call with same normalized query + language hits in-memory cache
    const second = await adapter.searchCities('  tashkent ', { language: 'en' });
    expect(second.source).toBe('online');
    expect(second.items).toEqual(first.items);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back seamlessly to local IANA timezones on network failure or HTTP error', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('Network offline');
    });

    const adapter = new OpenMeteoCitySearchAdapter({
      fetchFn: failingFetch as unknown as typeof fetch,
      getSupportedTimeZones: () => SAMPLE_IANA_ZONES,
    });

    const offline = await adapter.searchCities('Tokyo');
    expect(offline.source).toBe('offline');
    expect(offline.errorMessage).toBeDefined();
    expect(offline.items).toHaveLength(1);
    expect(offline.items[0]?.timeZone).toBe('Asia/Tokyo');
    expect(offline.items[0]?.city).toBe('Tokyo');

    // HTTP error also falls back safely to IANA zones
    const httpErrorAdapter = new OpenMeteoCitySearchAdapter({
      fetchFn: vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({}),
      })) as unknown as typeof fetch,
      getSupportedTimeZones: () => SAMPLE_IANA_ZONES,
    });

    const fallbackHttp = await httpErrorAdapter.searchCities('London');
    expect(fallbackHttp.source).toBe('offline');
    expect(fallbackHttp.items[0]?.timeZone).toBe('Europe/London');
  });

  it('uses offline IANA zones without calling fetch for empty or 1-char queries and skips Etc/GMT noise', async () => {
    const fetchSpy = vi.fn();
    const adapter = new OpenMeteoCitySearchAdapter({
      fetchFn: fetchSpy as unknown as typeof fetch,
      getSupportedTimeZones: () => SAMPLE_IANA_ZONES,
    });

    const emptyRes = await adapter.searchCities('');
    expect(emptyRes.source).toBe('offline');
    expect(fetchSpy).not.toHaveBeenCalled();
    // Etc/GMT+5 filtered out, Etc/UTC normalized to UTC
    expect(emptyRes.items.some((item) => item.timeZone === 'Etc/GMT+5')).toBe(false);
    expect(emptyRes.items.some((item) => item.timeZone === 'UTC')).toBe(true);

    const singleChar = await adapter.searchCities('T');
    expect(singleChar.source).toBe('offline');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(singleChar.items.some((item) => item.city === 'Tokyo')).toBe(true);
  });

  it('respects external AbortSignal without throwing', async () => {
    const controller = new AbortController();
    controller.abort();

    const fetchSpy = vi.fn();
    const adapter = new OpenMeteoCitySearchAdapter({
      fetchFn: fetchSpy as unknown as typeof fetch,
      getSupportedTimeZones: () => SAMPLE_IANA_ZONES,
    });

    const aborted = await adapter.searchCities('Paris', {
      signal: controller.signal,
    });
    expect(aborted.items).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
