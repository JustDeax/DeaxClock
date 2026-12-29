import {
  createInitialAlarmState,
  getAlarmCountdown,
  reduceAlarms,
  validateAlarmState,
  type AlarmAction,
  type AlarmCountdown,
  type AlarmItem,
  type AlarmState,
  type AlarmStatus,
  type TimeProvider,
  type TimestampMs,
} from '../../domain';
import type { SchedulerPort, VersionedStateStoragePort } from '../ports';
import { createExternalStore, type ExternalStore } from './external-store';
import { STORAGE_KEYS } from './storage-keys';

export interface AlarmViewItem {
  readonly alarm: AlarmItem;
  readonly countdown: AlarmCountdown | null;
}

export interface AlarmViewState {
  readonly state: AlarmState;
  readonly items: readonly AlarmViewItem[];
  readonly ringingAlarm: AlarmItem | null;
  readonly nowMs: TimestampMs;
  readonly lastStorageError: string | null;
}

export interface AlarmControllerDeps {
  readonly timeProvider: TimeProvider;
  readonly storage: VersionedStateStoragePort;
  readonly scheduler: SchedulerPort;
  readonly onAlarmsTriggered?: (alarms: readonly AlarmItem[]) => void;
  readonly onStopAlertAudio?: () => void;
  readonly onUserAudioInteraction?: () => void;
  readonly checkIntervalMs?: number;
}

export interface AlarmController extends ExternalStore<AlarmViewState> {
  addAlarm(input: {
    readonly id: string;
    readonly hours: number;
    readonly minutes: number;
    readonly label?: string;
    readonly status?: AlarmStatus;
  }): void;
  updateAlarm(input: {
    readonly id: string;
    readonly hours?: number;
    readonly minutes?: number;
    readonly label?: string;
    readonly status?: AlarmStatus;
  }): void;
  deleteAlarm(id: string): void;
  reorderAlarms(orderedIds: readonly string[]): void;
  setAlarmStatus(id: string, status: AlarmStatus): void;
  cycleAlarmStatus(id: string): void;
  dismissRinging(): void;
  snoozeRinging(snoozeMinutes?: number): void;
  checkTriggersNow(): void;
  restoreAlarms(items: readonly AlarmItem[]): void;
  dispose(): void;
}

function buildViewState(
  state: AlarmState,
  nowMs: TimestampMs,
  lastStorageError: string | null,
): AlarmViewState {
  const items: AlarmViewItem[] = state.items.map((alarm) => ({
    alarm,
    countdown: getAlarmCountdown(alarm, nowMs),
  }));
  const ringingAlarm =
    state.ringingAlarmId !== null
      ? (state.items.find((item) => item.id === state.ringingAlarmId) ?? null)
      : null;

  return {
    state,
    items,
    ringingAlarm,
    nowMs,
    lastStorageError,
  };
}

function hasActiveAlarms(state: AlarmState): boolean {
  return state.items.some((alarm) => alarm.status !== 'off');
}

function hasIdenticalDisplayedCountdowns(
  prevItems: readonly AlarmViewItem[],
  nextItems: readonly AlarmViewItem[],
): boolean {
  if (prevItems.length !== nextItems.length) {
    return false;
  }
  for (let i = 0; i < prevItems.length; i += 1) {
    if (
      prevItems[i]?.countdown?.formatted !== nextItems[i]?.countdown?.formatted
    ) {
      return false;
    }
  }
  return true;
}

export function createAlarmController(
  deps: AlarmControllerDeps,
): AlarmController {
  const {
    timeProvider,
    storage,
    scheduler,
    onAlarmsTriggered,
    onStopAlertAudio,
    onUserAudioInteraction,
    checkIntervalMs = 1_000,
  } = deps;

  const loaded = storage.readVersioned(STORAGE_KEYS.alarm, validateAlarmState);
  let domainState =
    loaded.ok && loaded.value !== null
      ? loaded.value
      : createInitialAlarmState();
  let storageError: string | null = loaded.ok ? null : loaded.error.message;

  const initialNow = timeProvider.now();
  const initialCheck = reduceAlarms(
    domainState,
    { type: 'CHECK_TRIGGERS' },
    initialNow,
  );
  domainState = initialCheck.state;

  const store = createExternalStore<AlarmViewState>(
    buildViewState(domainState, initialNow, storageError),
  );

  let stopCheck: (() => void) | null = null;
  let disposed = false;

  const persist = (stateToSave: AlarmState): string | null => {
    const writeResult = storage.writeVersioned(STORAGE_KEYS.alarm, stateToSave);
    return writeResult.ok ? null : writeResult.error.message;
  };

  const syncChecker = (stateToCheck: AlarmState): void => {
    if (disposed) {
      return;
    }
    const shouldCheck = hasActiveAlarms(stateToCheck);
    if (shouldCheck && stopCheck === null) {
      stopCheck = scheduler.every(checkIntervalMs, () => {
        checkTriggersInternal();
      });
    } else if (!shouldCheck && stopCheck !== null) {
      stopCheck();
      stopCheck = null;
    }
  };

  const checkTriggersInternal = (): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reduceAlarms(current.state, { type: 'CHECK_TRIGGERS' }, nowMs);
    let nextError = current.lastStorageError;

    if (result.state !== current.state) {
      nextError = persist(result.state);
    }

    const nextView = buildViewState(result.state, nowMs, nextError);
    if (
      result.state !== current.state ||
      nextError !== current.lastStorageError ||
      !hasIdenticalDisplayedCountdowns(current.items, nextView.items)
    ) {
      store.setState(nextView);
    }
    syncChecker(result.state);

    if (result.triggeredAlarms.length > 0) {
      onAlarmsTriggered?.(result.triggeredAlarms);
    }
  };

  const dispatch = (action: AlarmAction): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reduceAlarms(current.state, action, nowMs);
    const nextError =
      result.state !== current.state
        ? persist(result.state)
        : current.lastStorageError;

    const nextView = buildViewState(result.state, nowMs, nextError);
    if (
      result.state !== current.state ||
      nextError !== current.lastStorageError ||
      !hasIdenticalDisplayedCountdowns(current.items, nextView.items)
    ) {
      store.setState(nextView);
    }
    syncChecker(result.state);

    if (result.triggeredAlarms.length > 0) {
      onAlarmsTriggered?.(result.triggeredAlarms);
    }
  };

  if (initialCheck.triggeredAlarms.length > 0) {
    storageError = persist(domainState);
    store.setState(buildViewState(domainState, initialNow, storageError));
    onAlarmsTriggered?.(initialCheck.triggeredAlarms);
  }

  syncChecker(domainState);

  const stopVisibility = scheduler.onPageVisible(() => {
    if (hasActiveAlarms(store.getSnapshot().state)) {
      checkTriggersInternal();
    }
  });

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,

    addAlarm(input): void {
      if (input.status !== 'off') {
        onUserAudioInteraction?.();
      }
      dispatch({ type: 'ADD_ALARM', ...input });
    },

    updateAlarm(input): void {
      if (input.status !== 'off') {
        onUserAudioInteraction?.();
      }
      dispatch({ type: 'UPDATE_ALARM', ...input });
    },

    deleteAlarm(id: string): void {
      if (store.getSnapshot().state.ringingAlarmId === id) {
        onStopAlertAudio?.();
      }
      dispatch({ type: 'DELETE_ALARM', id });
    },

    reorderAlarms(orderedIds: readonly string[]): void {
      dispatch({ type: 'REORDER_ALARMS', orderedIds });
    },

    setAlarmStatus(id: string, status: AlarmStatus): void {
      if (status !== 'off') {
        onUserAudioInteraction?.();
      } else if (store.getSnapshot().state.ringingAlarmId === id) {
        onStopAlertAudio?.();
      }
      dispatch({ type: 'SET_ALARM_STATUS', id, status });
    },

    cycleAlarmStatus(id: string): void {
      onUserAudioInteraction?.();
      dispatch({ type: 'CYCLE_ALARM_STATUS', id });
    },

    dismissRinging(): void {
      onStopAlertAudio?.();
      dispatch({ type: 'DISMISS_RINGING' });
    },

    snoozeRinging(snoozeMinutes?: number): void {
      onStopAlertAudio?.();
      dispatch({ type: 'SNOOZE_RINGING', snoozeMinutes });
    },

    checkTriggersNow(): void {
      checkTriggersInternal();
    },

    restoreAlarms(items: readonly AlarmItem[]): void {
      onStopAlertAudio?.();
      const nowMs = timeProvider.now();
      const nextState = createInitialAlarmState(items);
      const checked = reduceAlarms(nextState, { type: 'CHECK_TRIGGERS' }, nowMs);
      const nextError = persist(checked.state);
      store.setState(buildViewState(checked.state, nowMs, nextError));
      syncChecker(checked.state);
    },

    dispose(): void {
      disposed = true;
      if (stopCheck !== null) {
        stopCheck();
        stopCheck = null;
      }
      stopVisibility();
    },
  };
}
