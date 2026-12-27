import {
  createBackupPayload,
  err,
  ok,
  parseAndValidateBackupJson,
  serializeBackupPayload,
  toLocalDateKey,
  type BackupPayload,
  type Result,
  type TimeProvider,
  type ValidationError,
} from '../../domain';
import type { SessionRepository, StorageError } from '../ports';
import type {
  AlarmController,
  AppShellController,
  PomodoroController,
  StatisticsController,
  StopwatchController,
  TimerController,
  WorldClockController,
} from '../stores';

export interface BackupExportResult {
  readonly payload: BackupPayload;
  readonly json: string;
  readonly fileName: string;
}

export type BackupImportError =
  | { readonly kind: 'validation'; readonly error: ValidationError }
  | { readonly kind: 'storage'; readonly error: StorageError };

export interface BackupServiceDeps {
  readonly timeProvider: TimeProvider;
  readonly sessionRepository: SessionRepository;
  readonly appShell: AppShellController;
  readonly worldClock: WorldClockController;
  readonly timer: TimerController;
  readonly pomodoro: PomodoroController;
  readonly stopwatch: StopwatchController;
  readonly alarm: AlarmController;
  readonly statistics: StatisticsController;
}

export interface BackupService {
  exportBackup(): Promise<Result<BackupExportResult, StorageError>>;
  importBackup(
    jsonText: string,
  ): Promise<Result<BackupPayload, BackupImportError>>;
}

export function createBackupService(deps: BackupServiceDeps): BackupService {
  const {
    timeProvider,
    sessionRepository,
    appShell,
    worldClock,
    timer,
    pomodoro,
    stopwatch,
    alarm,
    statistics,
  } = deps;

  return {
    async exportBackup(): Promise<Result<BackupExportResult, StorageError>> {
      const sessionsResult = await sessionRepository.getAll();
      if (!sessionsResult.ok) {
        return sessionsResult;
      }

      const nowMs = timeProvider.now();
      const timerState = timer.getSnapshot().state;
      const pomodoroState = pomodoro.getSnapshot().state;
      const stopwatchState = stopwatch.getSnapshot().state;

      const payload = createBackupPayload(
        {
          settings: appShell.getSnapshot().settings,
          worldClocks: worldClock.getSnapshot().state.items,
          savedTimers: timerState.savedTimers,
          alarms: alarm.getSnapshot().state.items,
          sessions: sessionsResult.value,
          activeStates: {
            timer: timerState,
            pomodoro: pomodoroState,
            stopwatch: stopwatchState,
          },
        },
        nowMs,
      );

      const json = serializeBackupPayload(payload);
      const dateStamp = toLocalDateKey(nowMs);
      const fileName = `deax-clock-backup-${dateStamp}.json`;

      return ok({ payload, json, fileName });
    },

    async importBackup(
      jsonText: string,
    ): Promise<Result<BackupPayload, BackupImportError>> {
      const validated = parseAndValidateBackupJson(jsonText);
      if (!validated.ok) {
        return err({ kind: 'validation', error: validated.error });
      }

      const payload = validated.value;

      // Persist validated sessions first via StatisticsController; abort if storage rejects
      const replaceSessionsResult = await statistics.replaceSessions(
        payload.sessions,
      );
      if (!replaceSessionsResult.ok) {
        return err({ kind: 'storage', error: replaceSessionsResult.error });
      }

      appShell.restoreSettings(payload.settings);
      worldClock.restoreItems(payload.worldClocks);

      if (payload.activeStates?.timer !== undefined) {
        timer.restoreState({
          ...payload.activeStates.timer,
          savedTimers:
            payload.activeStates.timer.savedTimers.length > 0
              ? payload.activeStates.timer.savedTimers
              : payload.savedTimers,
        });
      } else {
        timer.restoreSavedTimers(payload.savedTimers);
      }

      if (payload.activeStates?.pomodoro !== undefined) {
        pomodoro.restoreState(payload.activeStates.pomodoro);
      }

      if (payload.activeStates?.stopwatch !== undefined) {
        stopwatch.restoreState(payload.activeStates.stopwatch);
      }

      alarm.restoreAlarms(payload.alarms);

      return ok(payload);
    },
  };
}
