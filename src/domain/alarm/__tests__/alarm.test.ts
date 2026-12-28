import { describe, expect, it } from 'vitest';
import { MS_PER_HOUR, MS_PER_MINUTE } from '../../shared';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import {
  computeNextAlarmTriggerMs,
  createInitialAlarmState,
  getAlarmCountdown,
  reduceAlarms,
  validateAlarmState,
} from '../index';

describe('domain/alarm', () => {
  it('handles midnight crossover and year-end rollover cleanly', () => {
    // Local 2026-12-27 23:40:00
    const beforeMidnight = new Date(2026, 11, 27, 23, 40, 0, 0).getTime();
    const clock = new FakeTimeProvider(beforeMidnight);

    let state = createInitialAlarmState();
    state = reduceAlarms(
      state,
      {
        type: 'ADD_ALARM',
        id: 'after-midnight',
        hours: 0,
        minutes: 15,
        label: 'Late night check',
        status: 'once',
      },
      clock.now(),
    ).state;

    const alarm = state.items[0];
    expect(alarm).toBeDefined();
    if (!alarm) {
      return;
    }

    const expectedTrigger = new Date(2026, 11, 28, 0, 15, 0, 0).getTime();
    expect(alarm.nextTriggerAtMs).toBe(expectedTrigger);

    const countdown = getAlarmCountdown(alarm, clock.now());
    expect(countdown?.hours).toBe(0);
    expect(countdown?.minutes).toBe(35);
    expect(countdown?.formatted).toBe('00:35');

    // New Year's Eve 2026-12-31 23:50:00 -> alarm at 00:10 triggers 2027-01-01 00:10:00
    const nyeMs = new Date(2026, 11, 31, 23, 50, 0, 0).getTime();
    const nextYearTrigger = computeNextAlarmTriggerMs(0, 10, nyeMs);
    expect(nextYearTrigger).toBe(new Date(2027, 0, 1, 0, 10, 0, 0).getTime());
    expect(nextYearTrigger - nyeMs).toBe(20 * MS_PER_MINUTE);
  });

  it('auto-disables "once" alarms and reschedules "always" alarms across midnight', () => {
    const startMs = new Date(2026, 11, 27, 23, 55, 0, 0).getTime();
    const clock = new FakeTimeProvider(startMs);

    let state = createInitialAlarmState();
    state = reduceAlarms(
      state,
      { type: 'ADD_ALARM', id: 'one-shot', hours: 0, minutes: 5, status: 'once' },
      clock.now(),
    ).state;
    state = reduceAlarms(
      state,
      { type: 'ADD_ALARM', id: 'daily', hours: 0, minutes: 5, status: 'always' },
      clock.now(),
    ).state;

    // Advance 10 minutes -> crosses midnight to 2026-12-28 00:05:00
    clock.advanceBy(10 * MS_PER_MINUTE);
    const check = reduceAlarms(state, { type: 'CHECK_TRIGGERS' }, clock.now());

    expect(check.triggeredAlarms).toHaveLength(2);
    expect(check.state.ringingAlarmId).toBe('one-shot'); // preserves insertion order

    const oneShot = check.state.items.find((a) => a.id === 'one-shot');
    const daily = check.state.items.find((a) => a.id === 'daily');

    expect(oneShot?.status).toBe('off');
    expect(oneShot?.nextTriggerAtMs).toBeNull();

    expect(daily?.status).toBe('always');
    // Daily must now point strictly to 2026-12-29 00:05:00 (24h ahead)
    expect(daily?.nextTriggerAtMs).toBe(
      new Date(2026, 11, 29, 0, 5, 0, 0).getTime(),
    );

    // Snooze ringing alarm by 10 minutes
    const snoozed = reduceAlarms(
      check.state,
      { type: 'SNOOZE_RINGING', snoozeMinutes: 10 },
      clock.now(),
    ).state;
    expect(snoozed.ringingAlarmId).toBeNull();
    const snoozedOneShot = snoozed.items.find((a) => a.id === 'one-shot');
    expect(snoozedOneShot?.status).toBe('once');
    expect(snoozedOneShot?.nextTriggerAtMs).toBe(clock.now() + 10 * MS_PER_MINUTE);
  });

  it('preserves manual alarm order across add, REORDER_ALARMS, edit, and validateAlarmState', () => {
    const clock = new FakeTimeProvider(new Date(2026, 11, 27, 9, 0, 0, 0).getTime());
    let state = createInitialAlarmState();

    // Add out of chronological order -> appends in insertion order (no forced sort)
    state = reduceAlarms(
      state,
      { type: 'ADD_ALARM', id: 'evening', hours: 21, minutes: 30, status: 'once' },
      clock.now(),
    ).state;
    state = reduceAlarms(
      state,
      { type: 'ADD_ALARM', id: 'morning', hours: 6, minutes: 15, status: 'always' },
      clock.now(),
    ).state;
    state = reduceAlarms(
      state,
      { type: 'ADD_ALARM', id: 'noon', hours: 12, minutes: 0, status: 'off' },
      clock.now(),
    ).state;
    expect(state.items.map((a) => a.id)).toEqual(['evening', 'morning', 'noon']);

    // Manual reorder via REORDER_ALARMS (with unknown & omitted IDs handled safely)
    const reordered = reduceAlarms(
      state,
      { type: 'REORDER_ALARMS', orderedIds: ['noon', 'non-existent', 'evening'] },
      clock.now(),
    ).state;
    expect(reordered.items.map((a) => a.id)).toEqual(['noon', 'evening', 'morning']);

    // No-op reorder returns exact same state reference
    const same = reduceAlarms(
      reordered,
      { type: 'REORDER_ALARMS', orderedIds: ['noon', 'evening', 'morning'] },
      clock.now(),
    ).state;
    expect(same).toBe(reordered);

    // Updating an alarm's time must NOT re-sort and erase manual order
    const edited = reduceAlarms(
      reordered,
      { type: 'UPDATE_ALARM', id: 'evening', hours: 5, minutes: 0, label: 'Early' },
      clock.now(),
    ).state;
    expect(edited.items.map((a) => a.id)).toEqual(['noon', 'evening', 'morning']);
    expect(edited.items[1]?.hours).toBe(5);

    // Restoring through validateAlarmState and createInitialAlarmState preserves manual order
    const validated = validateAlarmState(JSON.parse(JSON.stringify(edited)));
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.value.items.map((a) => a.id)).toEqual([
        'noon',
        'evening',
        'morning',
      ]);
      const recreated = createInitialAlarmState(validated.value.items);
      expect(recreated.items.map((a) => a.id)).toEqual([
        'noon',
        'evening',
        'morning',
      ]);
    }
  });

  it('cycles status off -> once -> always -> off and validates serialized state', () => {
    const clock = new FakeTimeProvider(new Date(2026, 11, 27, 8, 0, 0, 0).getTime());
    let state = createInitialAlarmState();
    state = reduceAlarms(
      state,
      { type: 'ADD_ALARM', id: 'wake', hours: 7, minutes: 30, status: 'off' },
      clock.now(),
    ).state;

    state = reduceAlarms(state, { type: 'CYCLE_ALARM_STATUS', id: 'wake' }, clock.now()).state;
    const wakeAlarm = state.items[0];
    expect(wakeAlarm?.status).toBe('once');
    // 07:30 is earlier than 08:00, so countdown is 23h 30m
    expect(
      wakeAlarm !== undefined
        ? getAlarmCountdown(wakeAlarm, clock.now())?.remainingMs
        : undefined,
    ).toBe(23 * MS_PER_HOUR + 30 * MS_PER_MINUTE);

    state = reduceAlarms(state, { type: 'CYCLE_ALARM_STATUS', id: 'wake' }, clock.now()).state;
    expect(state.items[0]?.status).toBe('always');

    state = reduceAlarms(state, { type: 'CYCLE_ALARM_STATUS', id: 'wake' }, clock.now()).state;
    expect(state.items[0]?.status).toBe('off');

    expect(validateAlarmState(state).ok).toBe(true);
    expect(
      validateAlarmState({
        schemaVersion: 1,
        items: [{ id: 'x', hours: 25, minutes: 0, label: '', status: 'off' }],
      }).ok,
    ).toBe(false);
  });
});
