import { describe, expect, it } from 'vitest';
import { createInitialAlarmState, reduceAlarms } from '../../alarm';
import { createInitialPomodoroState } from '../../pomodoro';
import { DEFAULT_APP_SETTINGS } from '../../settings';
import { FakeTimeProvider } from '../../shared/__tests__/fake-time-provider';
import { createInitialStopwatchState } from '../../stopwatch';
import { createInitialTimerState, reduceTimer } from '../../timer';
import { createInitialWorldClockState } from '../../world-clock';
import {
  createBackupPayload,
  parseAndValidateBackupJson,
  serializeBackupPayload,
} from '../index';

describe('domain/backup', () => {
  it('round-trips a full backup including active runtime states', () => {
    const clock = new FakeTimeProvider(1_700_600_000_000, 'Asia/Tokyo');
    const worldClocks = createInitialWorldClockState(clock.getLocalTimeZone()).items;
    const timerState = reduceTimer(
      createInitialTimerState(60_000),
      { type: 'START' },
      clock.now(),
    ).state;
    const alarmState = reduceAlarms(
      createInitialAlarmState(),
      { type: 'ADD_ALARM', id: 'morning', hours: 7, minutes: 0, status: 'always' },
      clock.now(),
    ).state;

    const payload = createBackupPayload(
      {
        settings: { ...DEFAULT_APP_SETTINGS, themeMode: 'dark', paletteId: 'teal' },
        worldClocks,
        savedTimers: [
          {
            id: 'preset-1',
            name: 'Coffee',
            durationMs: 180_000,
            createdAt: clock.now(),
          },
        ],
        alarms: alarmState.items,
        sessions: [
          {
            id: 'sess-1',
            source: 'pomodoro',
            kind: 'pomodoro-work',
            startedAt: clock.now() - 1_500_000,
            endedAt: clock.now(),
            durationMs: 1_500_000,
            tag: 'deep-work',
          },
        ],
        activeStates: {
          timer: timerState,
          pomodoro: createInitialPomodoroState(),
          stopwatch: createInitialStopwatchState(),
        },
      },
      clock.now(),
    );

    const json = serializeBackupPayload(payload);
    const parsed = parseAndValidateBackupJson(json);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.settings.paletteId).toBe('teal');
      expect(parsed.value.worldClocks).toHaveLength(1);
      expect(parsed.value.alarms[0]?.id).toBe('morning');
      expect(parsed.value.sessions[0]?.tag).toBe('deep-work');
      expect(parsed.value.activeStates?.timer?.status).toBe('running');
    }
  });

  it('returns structured Result errors for malformed, truncated, or semantically broken JSON without throwing', () => {
    const malformedInputs = [
      '',
      '   ',
      '{ "schemaVersion": 1,',
      'not json at all',
      'null',
      '[]',
      '42',
    ];

    for (const badJson of malformedInputs) {
      const result = parseAndValidateBackupJson(badJson);
      expect(result.ok).toBe(false);
    }

    // Wrong schemaVersion
    const wrongVersion = parseAndValidateBackupJson(
      JSON.stringify({
        schemaVersion: 999,
        exportedAt: 1000,
        settings: DEFAULT_APP_SETTINGS,
        worldClocks: [],
        savedTimers: [],
        alarms: [],
        sessions: [],
      }),
    );
    expect(wrongVersion.ok).toBe(false);
    if (!wrongVersion.ok) {
      expect(wrongVersion.error.code).toBe('UNSUPPORTED_BACKUP_VERSION');
    }

    // Invalid nested alarm (hours: 99)
    const badNestedAlarm = parseAndValidateBackupJson(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: 1000,
        settings: DEFAULT_APP_SETTINGS,
        worldClocks: [],
        savedTimers: [],
        alarms: [
          {
            id: 'bad-alarm',
            hours: 99,
            minutes: 10,
            label: 'Impossible',
            status: 'once',
            nextTriggerAtMs: null,
            lastTriggeredAtMs: null,
          },
        ],
        sessions: [],
      }),
    );
    expect(badNestedAlarm.ok).toBe(false);
    if (!badNestedAlarm.ok) {
      expect(badNestedAlarm.error.code).toBe('INVALID_ALARM_HOURS');
      expect(badNestedAlarm.error.field).toBe('alarms[0].hours');
    }

    // Invalid nested active running timer missing targetEndAtMs
    const badActiveState = parseAndValidateBackupJson(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: 1000,
        settings: DEFAULT_APP_SETTINGS,
        worldClocks: [],
        savedTimers: [],
        alarms: [],
        sessions: [],
        activeStates: {
          timer: {
            schemaVersion: 1,
            status: 'running',
            configuredDurationMs: 60_000,
            startedAtMs: 100,
            targetEndAtMs: null,
            remainingAtPauseMs: 60_000,
            completedAtMs: null,
            activeSavedTimerId: null,
            activeLabel: null,
            savedTimers: [],
          },
        },
      }),
    );
    expect(badActiveState.ok).toBe(false);
    if (!badActiveState.ok) {
      expect(badActiveState.error.code).toBe('MISSING_TIMER_TARGET_END');
    }
  });
});
