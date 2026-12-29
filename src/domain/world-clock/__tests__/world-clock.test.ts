import { describe, expect, it } from 'vitest';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  CURRENT_CLOCK_ID,
  createCityFromIanaTimeZone,
  createInitialWorldClockState,
  deduplicateCities,
  filterCitiesByQuery,
  formatIanaLocationLabel,
  formatUtcOffset,
  getWorldClockSnapshot,
  getWorldClockSnapshots,
  isValidTimeZone,
  parseIanaTimeZone,
  reduceWorldClock,
  validateWorldClockState,
  type CityDefinition,
} from '../index';

const TOKYO_CITY: CityDefinition = {
  id: 'om-tokyo',
  city: 'Tokyo',
  country: 'Japan',
  timeZone: 'Asia/Tokyo',
};

const DELHI_CITY: CityDefinition = {
  id: 'om-delhi',
  city: 'New Delhi',
  country: 'India',
  timeZone: 'Asia/Kolkata',
};

const SEOUL_CITY: CityDefinition = {
  id: 'om-seoul',
  city: 'Seoul',
  country: 'South Korea',
  timeZone: 'Asia/Seoul',
};

const NEW_YORK_CITY: CityDefinition = {
  id: 'om-new-york',
  city: 'New York',
  country: 'United States',
  timeZone: 'America/New_York',
};

describe('domain/world-clock', () => {
  it('initializes with only the Current local clock and no default extra cities', () => {
    const clock = new FakeTimeProvider(Date.UTC(2026, 11, 27, 12, 0, 0), 'Europe/London');
    const state = createInitialWorldClockState(clock.getLocalTimeZone());

    expect(state.items).toHaveLength(1);
    expect(state.items[0]?.id).toBe(CURRENT_CLOCK_ID);
    expect(state.items[0]?.label).toBe('Current');
    expect(state.items[0]?.isCurrentLocal).toBe(true);
    expect(state.items[0]?.order).toBe(0);
  });

  it('parses IANA timezones, normalizes CityDefinitions, deduplicates, and filters cleanly', () => {
    expect(parseIanaTimeZone('Asia/Tashkent')).toEqual({
      city: 'Tashkent',
      region: 'Asia',
      timeZone: 'Asia/Tashkent',
    });
    expect(parseIanaTimeZone('America/Argentina/Buenos_Aires')).toEqual({
      city: 'Buenos Aires',
      region: 'Argentina, America',
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    expect(formatIanaLocationLabel('Asia/Tashkent')).toBe('Tashkent, Asia');
    expect(formatIanaLocationLabel('UTC')).toBe('UTC');

    const ianaNewYork = createCityFromIanaTimeZone('America/New_York');
    expect(ianaNewYork).toEqual({
      id: 'iana-america-new-york',
      city: 'New York',
      country: 'America',
      timeZone: 'America/New_York',
    });

    const deduped = deduplicateCities([NEW_YORK_CITY, ianaNewYork, TOKYO_CITY]);
    expect(deduped).toHaveLength(2);
    expect(deduped.map((c) => c.city)).toEqual(['New York', 'Tokyo']);

    expect(filterCitiesByQuery(deduped, 'new york')).toHaveLength(1);
    expect(filterCitiesByQuery(deduped, 'asia/tok')).toHaveLength(1);
  });

  it('computes accurate time, UTC offset (including half-hour zones), and day difference', () => {
    // 2026-12-27 22:30:00 UTC -> London 22:30 (UTC+0), Tokyo 07:30 next day (+1), New Delhi 04:00 next day (UTC+5:30)
    const clock = new FakeTimeProvider(Date.UTC(2026, 11, 27, 22, 30, 15), 'Europe/London');

    const tokyoSnap = getWorldClockSnapshot(
      {
        id: 'city-tokyo',
        cityId: TOKYO_CITY.id,
        label: TOKYO_CITY.city,
        country: TOKYO_CITY.country,
        timeZone: TOKYO_CITY.timeZone,
        isCurrentLocal: false,
        order: 1,
      },
      clock.now(),
      clock.getLocalTimeZone(),
    );
    expect(tokyoSnap.formattedTime).toBe('07:30');
    expect(tokyoSnap.formattedSeconds).toBe('15');
    expect(tokyoSnap.utcOffsetLabel).toBe('UTC+9');
    expect(tokyoSnap.dayDifference).toBe(1);

    const delhiSnap = getWorldClockSnapshot(
      {
        id: 'city-delhi',
        cityId: DELHI_CITY.id,
        label: DELHI_CITY.city,
        country: DELHI_CITY.country,
        timeZone: DELHI_CITY.timeZone,
        isCurrentLocal: false,
        order: 2,
      },
      clock.now(),
      clock.getLocalTimeZone(),
    );
    expect(delhiSnap.formattedTime).toBe('04:00');
    expect(delhiSnap.utcOffsetLabel).toBe('UTC+5:30');
    expect(delhiSnap.dayDifference).toBe(1);

    expect(formatUtcOffset(0)).toBe('UTC+0');
    expect(formatUtcOffset(-300)).toBe('UTC-5');
    expect(formatUtcOffset(345)).toBe('UTC+5:45');
  });

  it('formats world clock dates according to the selected locale (en / ru)', () => {
    // 2026-12-28 12:00:00 UTC is Monday, Dec 28
    const nowMs = Date.UTC(2026, 11, 28, 12, 0, 0);
    const utcItem = {
      id: CURRENT_CLOCK_ID,
      cityId: null,
      label: 'Current',
      country: '',
      timeZone: 'UTC',
      isCurrentLocal: true,
      order: 0,
    };

    const enSnap = getWorldClockSnapshot(utcItem, nowMs, 'UTC', 'en');
    const ruSnap = getWorldClockSnapshot(utcItem, nowMs, 'UTC', 'ru');

    expect(enSnap.formattedTime).toBe('12:00');
    expect(ruSnap.formattedTime).toBe('12:00');
    expect(enSnap.formattedDate).toBe('Mon, Dec 28');
    expect(ruSnap.formattedDate).toMatch(/^Пн,\s*28\s*дек/i);
  });

  it('adds, deduplicates by id or label+timeZone, and removes clocks immutably', () => {
    const initial = createInitialWorldClockState('UTC');

    const added = reduceWorldClock(initial, { type: 'ADD_CITY', city: SEOUL_CITY });
    expect(added.items).toHaveLength(2);
    expect(initial.items).toHaveLength(1); // original untouched

    // Adding duplicate city by id is a no-op
    const dedupedById = reduceWorldClock(added, { type: 'ADD_CITY', city: SEOUL_CITY });
    expect(dedupedById).toBe(added);

    // Adding same city name + timezone with a different (e.g. IANA) id is also a no-op
    const ianaSeoul = createCityFromIanaTimeZone('Asia/Seoul');
    const dedupedByZone = reduceWorldClock(added, { type: 'ADD_CITY', city: ianaSeoul });
    expect(dedupedByZone).toBe(added);

    // Removing Current without allowRemoveCurrent is protected
    const protectedState = reduceWorldClock(added, {
      type: 'REMOVE_CLOCK',
      id: CURRENT_CLOCK_ID,
    });
    expect(protectedState.items.some((item) => item.id === CURRENT_CLOCK_ID)).toBe(true);

    // Removing a regular city works and normalizes order
    const removed = reduceWorldClock(added, {
      type: 'REMOVE_CLOCK',
      id: `city-${SEOUL_CITY.id}`,
    });
    expect(removed.items).toHaveLength(1);
    expect(removed.items.map((i) => i.order)).toEqual([0]);
  });

  it('reorders world clocks while always keeping CURRENT_CLOCK_ID pinned first', () => {
    let state = createInitialWorldClockState('UTC');
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: TOKYO_CITY });
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: SEOUL_CITY });
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: NEW_YORK_CITY });

    const reordered = reduceWorldClock(state, {
      type: 'REORDER_CLOCKS',
      orderedIds: ['city-om-new-york', CURRENT_CLOCK_ID, 'city-om-tokyo'],
    });
    expect(reordered.items.map((item) => item.id)).toEqual([
      CURRENT_CLOCK_ID,
      'city-om-new-york',
      'city-om-tokyo',
      'city-om-seoul',
    ]);
    expect(reordered.items.map((item) => item.order)).toEqual([0, 1, 2, 3]);

    // No-op reorder returns exact same state reference
    const same = reduceWorldClock(reordered, {
      type: 'REORDER_CLOCKS',
      orderedIds: ['city-om-new-york', 'city-om-tokyo', 'city-om-seoul'],
    });
    expect(same).toBe(reordered);
  });

  it('validates serialized world clock state and rejects invalid timezones', () => {
    const valid = createInitialWorldClockState('Asia/Tokyo');
    expect(validateWorldClockState(valid).ok).toBe(true);

    const invalid = validateWorldClockState({
      schemaVersion: 1,
      items: [
        {
          id: 'bad',
          cityId: null,
          label: 'Mars',
          country: 'Solar',
          timeZone: 'Mars/Olympus',
          isCurrentLocal: false,
          order: 0,
        },
      ],
    });
    expect(invalid.ok).toBe(false);
  });

  it('batches world clock snapshots with cached Intl.DateTimeFormat accurately across time zones and locales', () => {
    const nowMs = Date.UTC(2026, 11, 28, 23, 15, 42);
    const localTimeZone = 'America/New_York';
    let state = createInitialWorldClockState(localTimeZone);
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: TOKYO_CITY });
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: DELHI_CITY });
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: NEW_YORK_CITY });

    expect(isValidTimeZone('Asia/Tokyo')).toBe(true);
    expect(isValidTimeZone('Asia/Tokyo')).toBe(true);
    expect(isValidTimeZone('Invalid/Zone')).toBe(false);
    expect(isValidTimeZone('Invalid/Zone')).toBe(false);

    for (const locale of ['en', 'ru'] as const) {
      const batched = getWorldClockSnapshots(
        state.items,
        nowMs,
        localTimeZone,
        locale,
      );
      const individual = state.items.map((item) =>
        getWorldClockSnapshot(item, nowMs, localTimeZone, locale),
      );
      expect(batched).toEqual(individual);
      expect(batched).toHaveLength(4);
      expect(batched[0]?.formattedTime).toBe('18:15');
      expect(batched[0]?.dayDifference).toBe(0);
      expect(batched[1]?.formattedTime).toBe('08:15');
      expect(batched[1]?.utcOffsetLabel).toBe('UTC+9');
      expect(batched[1]?.dayDifference).toBe(1);
      expect(batched[2]?.formattedTime).toBe('04:45');
      expect(batched[2]?.utcOffsetLabel).toBe('UTC+5:30');
      expect(batched[2]?.dayDifference).toBe(1);
    }

    // Subsequent tick reuses cached formatters cleanly
    const nextTick = getWorldClockSnapshots(
      state.items,
      nowMs + 1_000,
      localTimeZone,
      'en',
    );
    expect(nextTick[0]?.formattedSeconds).toBe('43');
    expect(nextTick[1]?.formattedSeconds).toBe('43');
    expect(getWorldClockSnapshots([], nowMs, localTimeZone, 'en')).toEqual([]);
  });
});
