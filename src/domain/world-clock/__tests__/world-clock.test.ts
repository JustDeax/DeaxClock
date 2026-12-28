import { describe, expect, it } from 'vitest';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  CURRENT_CLOCK_ID,
  createInitialWorldClockState,
  findCityById,
  formatUtcOffset,
  getWorldClockSnapshot,
  reduceWorldClock,
  searchCities,
  validateWorldClockState,
} from '../index';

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

  it('computes accurate time, UTC offset (including half-hour zones), and day difference', () => {
    // 2026-12-27 22:30:00 UTC -> London 22:30 (UTC+0), Tokyo 07:30 next day (+1), New Delhi 04:00 next day (UTC+5:30)
    const clock = new FakeTimeProvider(Date.UTC(2026, 11, 27, 22, 30, 15), 'Europe/London');
    const tokyo = findCityById('tokyo');
    const delhi = findCityById('delhi');
    const newYork = findCityById('new-york');

    expect(tokyo).toBeDefined();
    expect(delhi).toBeDefined();
    expect(newYork).toBeDefined();
    if (!tokyo || !delhi || !newYork) {
      return;
    }

    const tokyoSnap = getWorldClockSnapshot(
      {
        id: 'city-tokyo',
        cityId: tokyo.id,
        label: tokyo.city,
        country: tokyo.country,
        timeZone: tokyo.timeZone,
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
        cityId: delhi.id,
        label: delhi.city,
        country: delhi.country,
        timeZone: delhi.timeZone,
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

  it('searches popular and all cities separately and mutates state immutably', () => {
    const searchResult = searchCities('tok');
    expect(searchResult.popular.some((c) => c.id === 'tokyo')).toBe(true);
    expect(searchResult.all.some((c) => c.id === 'tokyo')).toBe(true);

    const initial = createInitialWorldClockState('UTC');
    const seoul = findCityById('seoul');
    expect(seoul).toBeDefined();
    if (!seoul) {
      return;
    }

    const added = reduceWorldClock(initial, { type: 'ADD_CITY', city: seoul });
    expect(added.items).toHaveLength(initial.items.length + 1);
    expect(initial.items).toHaveLength(1); // original untouched

    // Adding duplicate city is a no-op
    const deduped = reduceWorldClock(added, { type: 'ADD_CITY', city: seoul });
    expect(deduped).toBe(added);

    // Removing Current without allowRemoveCurrent is protected
    const protectedState = reduceWorldClock(added, {
      type: 'REMOVE_CLOCK',
      id: CURRENT_CLOCK_ID,
    });
    expect(protectedState.items.some((item) => item.id === CURRENT_CLOCK_ID)).toBe(true);

    // Removing a regular city works and normalizes order
    const removed = reduceWorldClock(added, {
      type: 'REMOVE_CLOCK',
      id: 'city-seoul',
    });
    expect(removed.items).toHaveLength(1);
    expect(removed.items.map((i) => i.order)).toEqual([0]);
  });

  it('reorders world clocks while always keeping CURRENT_CLOCK_ID pinned first', () => {
    const tokyo = findCityById('tokyo');
    const seoul = findCityById('seoul');
    const newYork = findCityById('new-york');
    expect(tokyo && seoul && newYork).toBeTruthy();
    if (!tokyo || !seoul || !newYork) {
      return;
    }

    let state = createInitialWorldClockState('UTC');
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: tokyo });
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: seoul });
    state = reduceWorldClock(state, { type: 'ADD_CITY', city: newYork });

    // Even when CURRENT_CLOCK_ID is placed later or omitted, it stays pinned at index 0
    const reordered = reduceWorldClock(state, {
      type: 'REORDER_CLOCKS',
      orderedIds: ['city-new-york', CURRENT_CLOCK_ID, 'city-tokyo'],
    });
    expect(reordered.items.map((item) => item.id)).toEqual([
      CURRENT_CLOCK_ID,
      'city-new-york',
      'city-tokyo',
      'city-seoul',
    ]);
    expect(reordered.items.map((item) => item.order)).toEqual([0, 1, 2, 3]);

    // No-op reorder returns exact same state reference
    const same = reduceWorldClock(reordered, {
      type: 'REORDER_CLOCKS',
      orderedIds: ['city-new-york', 'city-tokyo', 'city-seoul'],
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
});
