import {
  createInitialTimerState,
  getTimerSnapshot,
  reduceTimer,
  validateTimerState,
  type ActivitySessionRecord,
  type DurationMs,
  type SavedTimer,
  type TimeProvider,
  type TimerAction,
  type TimerDurationInput,
  type TimerSnapshot,
  type TimerState,
  type TimestampMs,
} from '../../domain';
import type { SchedulerPort, VersionedStateStoragePort } from '../ports';
import { createExternalStore, type ExternalStore } from './external-store';
import { STORAGE_KEYS } from './storage-keys';

export interface TimerViewState {
  readonly state: TimerState;
  readonly snapshot: TimerSnapshot;
  readonly nowMs: TimestampMs;
  readonly lastStorageError: string | null;
}

export interface TimerFinishedEvent {
  readonly label: string | null;
  readonly durationMs: DurationMs;
}

export interface TimerControllerDeps {
  readonly timeProvider: TimeProvider;
  readonly storage: VersionedStateStoragePort;
  readonly scheduler: SchedulerPort;
  readonly onSessionCompleted?: (session: ActivitySessionRecord) => void;
  readonly onTimerFinished?: (event: TimerFinishedEvent) => void;
  readonly onStopAlertAudio?: () => void;
  readonly onUserAudioInteraction?: () => void;
  readonly tickIntervalMs?: number;
}

export interface TimerController extends ExternalStore<TimerViewState> {
  setDurationParts(parts: TimerDurationInput): void;
  setDurationMs(durationMs: DurationMs): void;
  start(): void;
  pause(): void;
  toggleStartPause(): void;
  reset(): void;
  saveCurrentTimer(id: string, name: string): void;
  addSavedTimer(id: string, name: string, durationMs: DurationMs): void;
  renameSavedTimer(id: string, name: string): void;
  deleteSavedTimer(id: string): void;
  startSavedTimer(id: string): void;
  reorderSavedTimers(orderedIds: readonly string[]): void;
  syncNow(): void;
  restoreState(nextState: TimerState): void;
  restoreSavedTimers(savedTimers: readonly SavedTimer[]): void;
  dispose(): void;
}

function buildViewState(
  state: TimerState,
  nowMs: TimestampMs,
  lastStorageError: string | null,
): TimerViewState {
  return {
    state,
    snapshot: getTimerSnapshot(state, nowMs),
    nowMs,
    lastStorageError,
  };
}

export function createTimerController(
  deps: TimerControllerDeps,
): TimerController {
  const {
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted,
    onTimerFinished,
    onStopAlertAudio,
    onUserAudioInteraction,
    tickIntervalMs = 200,
  } = deps;

  const loaded = storage.readVersioned(STORAGE_KEYS.timer, validateTimerState);
  let domainState =
    loaded.ok && loaded.value !== null
      ? loaded.value
      : createInitialTimerState();
  let storageError: string | null = loaded.ok ? null : loaded.error.message;

  const initialNow = timeProvider.now();
  const rehydrateResult = reduceTimer(domainState, { type: 'TICK' }, initialNow);
  domainState = rehydrateResult.state;

  const store = createExternalStore<TimerViewState>(
    buildViewState(domainState, initialNow, storageError),
  );

  let stopTick: (() => void) | null = null;
  let disposed = false;

  const persist = (stateToSave: TimerState): string | null => {
    const writeResult = storage.writeVersioned(STORAGE_KEYS.timer, stateToSave);
    return writeResult.ok ? null : writeResult.error.message;
  };

  const syncTicker = (stateToCheck: TimerState): void => {
    if (disposed) {
      return;
    }
    const shouldRun = stateToCheck.status === 'running';
    if (shouldRun && stopTick === null) {
      stopTick = scheduler.every(tickIntervalMs, () => {
        tickInternal();
      });
    } else if (!shouldRun && stopTick !== null) {
      stopTick();
      stopTick = null;
    }
  };

  const emitCompletionSideEffects = (
    finishedState: TimerState,
    completedSession: ActivitySessionRecord | undefined,
  ): void => {
    if (completedSession !== undefined) {
      onSessionCompleted?.(completedSession);
    }
    onTimerFinished?.({
      label: finishedState.activeLabel,
      durationMs: finishedState.configuredDurationMs,
    });
  };

  const tickInternal = (): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reduceTimer(current.state, { type: 'TICK' }, nowMs);
    let nextError = current.lastStorageError;

    if (result.state !== current.state) {
      nextError = persist(result.state);
    }

    store.setState(buildViewState(result.state, nowMs, nextError));
    syncTicker(result.state);

    if (result.justFinished) {
      emitCompletionSideEffects(result.state, result.completedSession);
    }
  };

  const dispatch = (action: TimerAction): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reduceTimer(current.state, action, nowMs);
    const nextError =
      result.state !== current.state
        ? persist(result.state)
        : current.lastStorageError;

    store.setState(buildViewState(result.state, nowMs, nextError));
    syncTicker(result.state);

    if (result.justFinished) {
      emitCompletionSideEffects(result.state, result.completedSession);
    }
  };

  if (rehydrateResult.justFinished) {
    storageError = persist(domainState);
    store.setState(buildViewState(domainState, initialNow, storageError));
    emitCompletionSideEffects(domainState, rehydrateResult.completedSession);
  }

  syncTicker(domainState);

  const stopVisibility = scheduler.onPageVisible(() => {
    if (store.getSnapshot().state.status === 'running') {
      tickInternal();
    }
  });

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,

    setDurationParts(parts: TimerDurationInput): void {
      onStopAlertAudio?.();
      dispatch({ type: 'SET_DURATION_PARTS', parts });
    },

    setDurationMs(durationMs: DurationMs): void {
      onStopAlertAudio?.();
      dispatch({ type: 'SET_DURATION_MS', durationMs });
    },

    start(): void {
      onStopAlertAudio?.();
      onUserAudioInteraction?.();
      dispatch({ type: 'START' });
    },

    pause(): void {
      dispatch({ type: 'PAUSE' });
    },

    toggleStartPause(): void {
      if (store.getSnapshot().state.status !== 'running') {
        onStopAlertAudio?.();
        onUserAudioInteraction?.();
      }
      dispatch({ type: 'TOGGLE_START_PAUSE' });
    },

    reset(): void {
      onStopAlertAudio?.();
      dispatch({ type: 'RESET' });
    },

    saveCurrentTimer(id: string, name: string): void {
      dispatch({ type: 'SAVE_CURRENT_TIMER', id, name });
    },

    addSavedTimer(id: string, name: string, durationMs: DurationMs): void {
      dispatch({ type: 'ADD_SAVED_TIMER', id, name, durationMs });
    },

    renameSavedTimer(id: string, name: string): void {
      dispatch({ type: 'RENAME_SAVED_TIMER', id, name });
    },

    deleteSavedTimer(id: string): void {
      dispatch({ type: 'DELETE_SAVED_TIMER', id });
    },

    startSavedTimer(id: string): void {
      onStopAlertAudio?.();
      onUserAudioInteraction?.();
      dispatch({ type: 'START_SAVED_TIMER', id });
    },

    reorderSavedTimers(orderedIds: readonly string[]): void {
      dispatch({ type: 'REORDER_SAVED_TIMERS', orderedIds });
    },

    syncNow(): void {
      tickInternal();
    },

    restoreState(nextState: TimerState): void {
      onStopAlertAudio?.();
      const nowMs = timeProvider.now();
      const synced = reduceTimer(nextState, { type: 'TICK' }, nowMs);
      const nextError = persist(synced.state);
      store.setState(buildViewState(synced.state, nowMs, nextError));
      syncTicker(synced.state);
      if (synced.justFinished) {
        emitCompletionSideEffects(synced.state, synced.completedSession);
      }
    },

    restoreSavedTimers(savedTimers: readonly SavedTimer[]): void {
      const nowMs = timeProvider.now();
      const current = store.getSnapshot();
      const nextState: TimerState = {
        ...current.state,
        savedTimers: [...savedTimers],
      };
      const nextError = persist(nextState);
      store.setState(buildViewState(nextState, nowMs, nextError));
    },

    dispose(): void {
      disposed = true;
      if (stopTick !== null) {
        stopTick();
        stopTick = null;
      }
      stopVisibility();
    },
  };
}
