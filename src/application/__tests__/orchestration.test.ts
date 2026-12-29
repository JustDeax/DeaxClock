import { describe, expect, it } from 'vitest';
import {
  MS_PER_MINUTE,
  MS_PER_SECOND,
  createCityFromIanaTimeZone,
} from '../../domain';
import { FakeTimeProvider } from '../../domain/shared/__tests__/fake-time-provider';
import {
  createAlarmController,
  createAlertService,
  createAppShellController,
  createBackupService,
  createPomodoroController,
  createStatisticsController,
  createStopwatchController,
  createTimerController,
  createWorldClockController,
} from '../index';
import {
  FakeAudioPort,
  FakeNavigationPort,
  FakeNotificationPort,
  FakeScheduler,
  FakeThemeSurfacePort,
  InMemorySessionRepository,
  InMemoryVersionedStorage,
} from './fakes';

function buildTestApp(initialTimeMs: number) {
  const timeProvider = new FakeTimeProvider(initialTimeMs, 'UTC');
  const scheduler = new FakeScheduler();
  const storage = new InMemoryVersionedStorage();
  const sessionRepository = new InMemorySessionRepository();
  const audio = new FakeAudioPort();
  const notifications = new FakeNotificationPort();
  const navigation = new FakeNavigationPort();
  const themeSurface = new FakeThemeSurfacePort();

  const appShell = createAppShellController({
    storage,
    navigation,
    themeSurface,
    timeProvider,
  });

  const alertService = createAlertService({
    audio,
    notifications,
    getSettings: () => appShell.getSnapshot().settings,
  });

  const statistics = createStatisticsController({
    sessionRepository,
    timeProvider,
    initialRange: 'day',
  });

  const worldClock = createWorldClockController({
    timeProvider,
    storage,
    scheduler,
    getLocale: () => appShell.getSnapshot().settings.locale,
  });

  const timer = createTimerController({
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted: (session) => {
      void statistics.recordSession(session);
    },
    onTimerFinished: (event) => {
      alertService.notifyTimerFinished(event);
    },
    onStopAlertAudio: () => {
      alertService.clearTimerAlert();
    },
    onUserAudioInteraction: () => {
      void alertService.unlockAudio();
    },
  });

  const pomodoro = createPomodoroController({
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted: (session) => {
      void statistics.recordSession(session);
    },
    onPhaseCompleted: (event) => {
      alertService.notifyPomodoroPhaseCompleted(event);
    },
    onStopAlertAudio: () => {
      alertService.clearPomodoroAlert();
    },
    onUserAudioInteraction: () => {
      void alertService.unlockAudio();
    },
  });

  const stopwatch = createStopwatchController({
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted: (session) => {
      void statistics.recordSession(session);
    },
  });

  const alarm = createAlarmController({
    timeProvider,
    storage,
    scheduler,
    onAlarmsTriggered: (alarms) => {
      alertService.notifyAlarmsTriggered(alarms);
    },
    onStopAlertAudio: () => {
      alertService.clearAlarmAlert();
    },
    onUserAudioInteraction: () => {
      void alertService.unlockAudio();
    },
  });

  const backupService = createBackupService({
    timeProvider,
    sessionRepository,
    appShell,
    worldClock,
    timer,
    pomodoro,
    stopwatch,
    alarm,
    statistics,
  });

  return {
    timeProvider,
    scheduler,
    storage,
    sessionRepository,
    audio,
    notifications,
    navigation,
    themeSurface,
    alertService,
    appShell,
    worldClock,
    timer,
    pomodoro,
    stopwatch,
    alarm,
    statistics,
    backupService,
    dispose() {
      worldClock.dispose();
      timer.dispose();
      pomodoro.dispose();
      stopwatch.dispose();
      alarm.dispose();
      appShell.dispose();
    },
  };
}

describe('application orchestration & independence', () => {
  it('keeps timer, pomodoro, stopwatch, and alarm running independently across tab switches and orchestrates sessions + alerts', async () => {
    const startMs = new Date(2026, 11, 27, 10, 0, 0, 0).getTime();
    const app = buildTestApp(startMs);
    await app.statistics.hydrate();

    // Start Timer (2 min), Pomodoro (25 min), Stopwatch, and arm Alarm (10:05)
    app.timer.setDurationMs(2 * MS_PER_MINUTE);
    app.timer.start();
    app.pomodoro.start();
    app.stopwatch.start();
    app.alarm.addAlarm({
      id: 'standup',
      hours: 10,
      minutes: 5,
      label: 'Daily Standup',
      status: 'once',
    });

    // Switch across tabs — nothing should pause or reset
    app.appShell.setActiveTab('world-clock');
    app.appShell.setActiveTab('stopwatch');
    app.appShell.setActiveTab('alarm');
    app.appShell.setActiveTab('world-clock');

    expect(app.timer.getSnapshot().state.status).toBe('running');
    expect(app.pomodoro.getSnapshot().state.status).toBe('running');
    expect(app.stopwatch.getSnapshot().state.status).toBe('running');
    expect(app.audio.unlockCount).toBeGreaterThanOrEqual(3);

    // Advance 2 minutes -> Timer finishes automatically on background tick!
    app.timeProvider.advanceBy(2 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    expect(app.timer.getSnapshot().state.status).toBe('finished');
    expect(app.audio.played).toHaveLength(1);
    expect(app.audio.played[0]?.preset).toBe('bell'); // default timerSoundId
    expect(app.audio.played[0]?.options?.loop).toBe(true);
    expect(app.audio.played[0]?.options?.graduallyIncrease).toBe(true);
    expect(app.notifications.sent[0]?.title).toContain('Timer finished');
    expect(app.statistics.getSnapshot().summary.bySource.timer.sessionCount).toBe(1);

    // Advance 3 more minutes (10:05) -> Alarm triggers with looping audio!
    app.timeProvider.advanceBy(3 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    expect(app.alarm.getSnapshot().ringingAlarm?.id).toBe('standup');
    expect(app.audio.played[1]?.preset).toBe('chime'); // default alarmSoundId
    expect(app.audio.played[1]?.options?.loop).toBe(true);
    expect(app.notifications.sent[1]?.title).toContain('10:05');

    // Dismiss alarm stops looping sound
    app.alarm.dismissRinging();
    expect(app.alarm.getSnapshot().ringingAlarm).toBeNull();
    expect(app.audio.isPlaying()).toBe(false);

    // Advance 20 more minutes (25 min total) -> Pomodoro Work completes -> saved to SessionRepository & Statistics!
    app.timeProvider.advanceBy(20 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    expect(app.pomodoro.getSnapshot().state.phase).toBe('short-break');
    expect(app.audio.played[2]?.preset).toBe('bell');
    expect(app.audio.played[2]?.options?.loop).toBe(true);
    expect(app.audio.played[2]?.options?.graduallyIncrease).toBe(true);
    expect(
      app.statistics.getSnapshot().summary.bySource.pomodoro.sessionCount,
    ).toBe(1);
    expect(app.notifications.sent[2]?.title).toContain('Pomodoro: Work complete');

    // Resetting Stopwatch records stopwatch session in Statistics
    app.stopwatch.reset();
    const persistedSessions = await app.sessionRepository.getAll();
    expect(persistedSessions.ok).toBe(true);
    if (persistedSessions.ok) {
      expect(persistedSessions.value).toHaveLength(3);
      expect(persistedSessions.value.map((s) => s.source).sort()).toEqual([
        'pomodoro',
        'stopwatch',
        'timer',
      ]);
    }

    app.dispose();
  });

  it('avoids unnecessary UI interval ticks when Stopwatch or WorldClock have no active subscribers', () => {
    const app = buildTestApp(1_700_000_000_000);
    expect(app.scheduler.activeIntervalCount).toBe(0);

    // Starting stopwatch without UI subscribers creates 0 intervals, yet tracks exact elapsed time
    app.stopwatch.start();
    expect(app.scheduler.activeIntervalCount).toBe(0);

    app.timeProvider.advanceBy(15 * MS_PER_SECOND);
    // Subscribe UI -> starts 50ms ticker and immediately shows 15s
    const unsubStopwatch = app.stopwatch.subscribe(() => undefined);
    expect(app.scheduler.activeIntervalCount).toBe(1);
    expect(app.stopwatch.getSnapshot().snapshot.elapsedMs).toBe(15 * MS_PER_SECOND);

    // Unsubscribe (switching away from Stopwatch tab) -> immediately cleans up 50ms ticker while running!
    unsubStopwatch();
    expect(app.scheduler.activeIntervalCount).toBe(0);
    expect(app.stopwatch.getSnapshot().state.status).toBe('running');

    // WorldClock also only runs its 1s ticker while subscribed
    const unsubWorld = app.worldClock.subscribe(() => undefined);
    expect(app.scheduler.activeIntervalCount).toBe(1);
    unsubWorld();
    expect(app.scheduler.activeIntervalCount).toBe(0);

    app.dispose();
  });

  it('exports a complete JSON backup, rejects invalid JSON safely, and restores full state on valid import', async () => {
    const startMs = new Date(2026, 11, 27, 12, 0, 0, 0).getTime();
    const app = buildTestApp(startMs);
    await app.statistics.hydrate();

    // Populate every module
    app.appShell.setLocale('ru');
    app.appShell.setThemeMode('dark');
    app.appShell.setPaletteId('sage');
    app.appShell.setCustomAccentHex('#3366FF');

    const seoul = createCityFromIanaTimeZone('Asia/Seoul');
    app.worldClock.addCity(seoul);

    app.timer.addSavedTimer('coffee', 'Pour Over', 4 * MS_PER_MINUTE);
    app.timer.setDurationMs(10 * MS_PER_MINUTE);
    app.alarm.addAlarm({
      id: 'wake',
      hours: 6,
      minutes: 45,
      label: 'Morning',
      status: 'always',
    });
    await app.statistics.recordSession({
      id: 'hist-1',
      source: 'pomodoro',
      kind: 'pomodoro-work',
      startedAt: startMs - 25 * MS_PER_MINUTE,
      endedAt: startMs,
      durationMs: 25 * MS_PER_MINUTE,
      tag: 'writing',
    });

    // Export full backup
    const exported = await app.backupService.exportBackup();
    expect(exported.ok).toBe(true);
    if (!exported.ok) {
      return;
    }
    expect(exported.value.fileName).toBe('deax-clock-backup-2026-12-27.json');

    // Attempting to import corrupt JSON must fail and keep live state untouched
    const badImport = await app.backupService.importBackup('{ "schemaVersion": 1,');
    expect(badImport.ok).toBe(false);
    if (!badImport.ok) {
      expect(badImport.error.kind).toBe('validation');
    }
    expect(app.appShell.getSnapshot().settings.paletteId).toBe('sage');
    expect(app.statistics.getSnapshot().sessions).toHaveLength(1);

    // Wipe/mutate app state, then restore from backup JSON
    app.appShell.resetSettings();
    app.alarm.deleteAlarm('wake');
    await app.statistics.clearAll();
    expect(app.alarm.getSnapshot().items).toHaveLength(0);
    expect(app.statistics.getSnapshot().sessions).toHaveLength(0);

    const restored = await app.backupService.importBackup(exported.value.json);
    expect(restored.ok).toBe(true);

    expect(app.appShell.getSnapshot().settings.locale).toBe('ru');
    expect(app.appShell.getSnapshot().settings.themeMode).toBe('dark');
    expect(app.appShell.getSnapshot().settings.paletteId).toBe('sage');
    expect(app.appShell.getSnapshot().settings.customAccentHex).toBe('#3366FF');
    expect(
      app.worldClock.getSnapshot().state.items.some((i) => i.timeZone === 'Asia/Seoul'),
    ).toBe(true);
    expect(
      app.timer
        .getSnapshot()
        .state.savedTimers.some((t) => t.id === 'coffee' && t.name === 'Pour Over'),
    ).toBe(true);
    expect(app.alarm.getSnapshot().state.items[0]?.id).toBe('wake');
    expect(app.statistics.getSnapshot().sessions).toHaveLength(1);
    expect(app.statistics.getSnapshot().summary.byTag[0]?.tag).toBe('writing');

    app.dispose();
  });

  it('publishes global alert banners for Alarm and Pomodoro across tabs and recovers from autoplay blocks', async () => {
    const startMs = new Date(2026, 11, 27, 8, 0, 0, 0).getTime();
    const app = buildTestApp(startMs);
    await app.statistics.hydrate();

    // User stays on World Clock tab while Pomodoro runs and Alarm is armed
    app.appShell.setActiveTab('world-clock');
    app.alarm.addAlarm({
      id: 'morning-bell',
      hours: 8,
      minutes: 5,
      label: 'Coffee break',
      status: 'once',
    });

    // Simulate browser blocking autoplay before gesture
    app.audio.simulateAutoplayBlocked = true;

    app.timeProvider.advanceBy(5 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    // Global alert banner appears even though active tab is still World Clock
    expect(app.appShell.getSnapshot().activeTab).toBe('world-clock');
    expect(app.alertService.getSnapshot().activeAlert).toEqual({
      kind: 'alarm',
      alarmId: 'morning-bell',
      timeLabel: '08:05',
      label: 'Coffee break',
      count: 1,
    });
    expect(app.alertService.getSnapshot().audioAutoplayBlocked).toBe(true);

    // User clicks "Tap to play" -> unlocks audio and plays the blocked looping alarm chime
    await app.alertService.retryBlockedAlertSound();
    expect(app.alertService.getSnapshot().audioAutoplayBlocked).toBe(false);
    expect(app.audio.isPlaying()).toBe(true);

    // Snoozing clears global alert banner and stops sound
    app.alarm.snoozeRinging(10);
    expect(app.alertService.getSnapshot().activeAlert).toBeNull();
    expect(app.audio.isPlaying()).toBe(false);

    // Pomodoro completion emits global Pomodoro alert and persists session into repository
    app.pomodoro.start();
    app.timeProvider.advanceBy(25 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    expect(app.alertService.getSnapshot().activeAlert).toEqual({
      kind: 'pomodoro',
      completedPhase: 'work',
      nextPhase: 'short-break',
    });

    const saved = await app.sessionRepository.getAll();
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.value).toHaveLength(1);
      expect(saved.value[0]?.kind).toBe('pomodoro-work');
    }

    app.alertService.dismissAlert();
    expect(app.alertService.getSnapshot().activeAlert).toBeNull();

    app.dispose();
  });

  it('persists manual reorder order for World Clock, Saved Timers, and Alarms', () => {
    const startMs = new Date(2026, 11, 27, 9, 0, 0, 0).getTime();
    const app = buildTestApp(startMs);

    // World Clock: starts with only local clock; added cities reorder cleanly while keeping local pinned
    expect(app.worldClock.getSnapshot().state.items).toHaveLength(1);
    const tokyo = createCityFromIanaTimeZone('Asia/Tokyo');
    const london = createCityFromIanaTimeZone('Europe/London');
    app.worldClock.addCity(tokyo);
    app.worldClock.addCity(london);
    app.worldClock.reorderClocks([`city-${london.id}`, `city-${tokyo.id}`]);
    expect(app.worldClock.getSnapshot().state.items.map((i) => i.id)).toEqual([
      'current-local',
      `city-${london.id}`,
      `city-${tokyo.id}`,
    ]);

    // Timer: starts with 3 default saved timers and persists reorder
    const initialSavedIds = app.timer
      .getSnapshot()
      .state.savedTimers.map((t) => t.id);
    expect(initialSavedIds).toHaveLength(3);
    const reversedSavedIds = [...initialSavedIds].reverse();
    app.timer.reorderSavedTimers(reversedSavedIds);
    expect(app.timer.getSnapshot().state.savedTimers.map((t) => t.id)).toEqual(
      reversedSavedIds,
    );

    // Alarms: preserves insertion order and persists manual reorder
    app.alarm.addAlarm({ id: 'a-late', hours: 22, minutes: 0, status: 'off' });
    app.alarm.addAlarm({ id: 'a-early', hours: 6, minutes: 30, status: 'once' });
    app.alarm.reorderAlarms(['a-early', 'a-late']);
    expect(app.alarm.getSnapshot().state.items.map((a) => a.id)).toEqual([
      'a-early',
      'a-late',
    ]);

    app.dispose();
  });

  it('stops timer and pomodoro looping alerts on reset/action without silencing unrelated alerts and plays previews without gradual ramp', () => {
    const startMs = new Date(2026, 6, 15, 9, 0, 0, 0).getTime();
    const app = buildTestApp(startMs);

    // Preview plays single-shot at full volume (no gradual fade-in) even though graduallyIncreaseSound defaults to true
    expect(app.appShell.getSnapshot().settings.graduallyIncreaseSound).toBe(true);
    app.alertService.previewSound('marimba');
    expect(app.audio.played[0]).toEqual({
      preset: 'marimba',
      options: {
        graduallyIncrease: false,
        loop: false,
      },
    });

    // Timer completion starts looping gradual alert; timer.reset() clears and silences it
    app.timer.setDurationMs(MS_PER_MINUTE);
    app.timer.start();
    app.timeProvider.advanceBy(MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    expect(app.alertService.getSnapshot().activeAlert?.kind).toBe('timer');
    expect(app.audio.isPlaying()).toBe(true);
    expect(app.audio.played[1]?.options).toEqual({
      graduallyIncrease: true,
      loop: true,
    });

    app.timer.reset();
    expect(app.alertService.getSnapshot().activeAlert).toBeNull();
    expect(app.audio.isPlaying()).toBe(false);

    // Trigger an alarm and verify timer.reset() / pomodoro.resetPhase() do NOT silence the alarm alert
    app.alarm.addAlarm({
      id: 'focus-alarm',
      hours: 9,
      minutes: 5,
      label: 'Check-in',
      status: 'once',
    });
    app.timeProvider.advanceBy(4 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();

    expect(app.alertService.getSnapshot().activeAlert?.kind).toBe('alarm');
    expect(app.audio.isPlaying()).toBe(true);

    app.timer.reset();
    app.pomodoro.resetPhase();
    expect(app.alertService.getSnapshot().activeAlert?.kind).toBe('alarm');
    expect(app.audio.isPlaying()).toBe(true);

    // Dismissing alarm clears it cleanly
    app.alarm.dismissRinging();
    expect(app.alertService.getSnapshot().activeAlert).toBeNull();
    expect(app.audio.isPlaying()).toBe(false);

    // Pomodoro completion loops and is cleared when starting next phase
    app.pomodoro.start();
    app.timeProvider.advanceBy(25 * MS_PER_MINUTE);
    app.scheduler.triggerIntervals();
    expect(app.alertService.getSnapshot().activeAlert?.kind).toBe('pomodoro');
    expect(app.audio.isPlaying()).toBe(true);

    app.pomodoro.start();
    expect(app.alertService.getSnapshot().activeAlert).toBeNull();
    expect(app.audio.isPlaying()).toBe(false);

    app.dispose();
  });

  it('throttles stopwatch ticks to 1,000ms in background and switches to 50ms only while high-frequency consumers are active', () => {
    const app = buildTestApp(1_700_000_000_000);
    app.stopwatch.start();

    // Background subscriber (e.g. GlobalStatusChip / NavRunningBadge) ticks at 1,000ms
    const unsubBg = app.stopwatch.subscribe(() => undefined);
    expect(app.scheduler.activeIntervals).toEqual([1_000]);

    // Mounting StopwatchPage acquires high-frequency 50ms ticks
    const releaseHf = app.stopwatch.acquireHighFrequency();
    expect(app.scheduler.activeIntervals).toEqual([50]);

    // Second high-frequency consumer keeps 50ms until all consumers release
    const releaseHf2 = app.stopwatch.acquireHighFrequency();
    releaseHf();
    expect(app.scheduler.activeIntervals).toEqual([50]);

    // Idempotent release of first handle must not drop the second consumer
    releaseHf();
    expect(app.scheduler.activeIntervals).toEqual([50]);

    // Releasing final high-frequency consumer downgrades cleanly back to 1,000ms
    releaseHf2();
    expect(app.scheduler.activeIntervals).toEqual([1_000]);

    unsubBg();
    expect(app.scheduler.activeIntervalCount).toBe(0);
    app.dispose();
  });

  it('skips redundant AlarmController notifications when displayed minute countdowns have not changed, while firing triggers promptly', () => {
    const startMs = new Date(2026, 11, 27, 10, 0, 0, 0).getTime();
    const app = buildTestApp(startMs);

    app.alarm.addAlarm({
      id: 'meeting',
      hours: 10,
      minutes: 2,
      label: 'Sync',
      status: 'once',
    });

    let notifications = 0;
    const unsub = app.alarm.subscribe(() => {
      notifications += 1;
    });

    // At 10:00:00, remaining is 2m00s -> formatted "00:02".
    // Advancing 1s..59s stays inside "00:02" (remaining 1m59s..1m01s -> ceil = 2m).
    for (let sec = 1; sec <= 59; sec += 1) {
      app.timeProvider.advanceBy(MS_PER_SECOND);
      app.scheduler.triggerIntervals();
    }
    expect(notifications).toBe(0);

    // At 10:01:00, remaining is 1m00s -> formatted changes to "00:01" -> notifies once!
    app.timeProvider.advanceBy(MS_PER_SECOND);
    app.scheduler.triggerIntervals();
    expect(notifications).toBe(1);
    expect(app.alarm.getSnapshot().items[0]?.countdown?.formatted).toBe('00:01');

    // Advancing 59 more seconds stays inside "00:01" -> 0 notifications
    for (let sec = 1; sec <= 59; sec += 1) {
      app.timeProvider.advanceBy(MS_PER_SECOND);
      app.scheduler.triggerIntervals();
    }
    expect(notifications).toBe(1);
    expect(app.alarm.getSnapshot().ringingAlarm).toBeNull();

    // At exact trigger second 10:02:00 -> triggers immediately and notifies!
    app.timeProvider.advanceBy(MS_PER_SECOND);
    app.scheduler.triggerIntervals();
    expect(notifications).toBe(2);
    expect(app.alarm.getSnapshot().ringingAlarm?.id).toBe('meeting');

    unsub();
    app.dispose();
  });
});
