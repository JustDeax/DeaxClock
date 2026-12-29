import {
  createInitialStopwatchState,
  getStopwatchSnapshot,
  reduceStopwatch,
  validateStopwatchState,
  type ActivitySessionRecord,
  type StopwatchAction,
  type StopwatchSnapshot,
  type StopwatchState,
  type TimeProvider,
  type TimestampMs,
} from '../../domain';
import type { SchedulerPort, VersionedStateStoragePort } from '../ports';
import {
  createExternalStore,
  type ExternalStore,
  type StoreListener,
} from './external-store';
import { STORAGE_KEYS } from './storage-keys';

export interface StopwatchViewState {
  readonly state: StopwatchState;
  readonly snapshot: StopwatchSnapshot;
  readonly nowMs: TimestampMs;
  readonly lastStorageError: string | null;
}

export interface StopwatchControllerDeps {
  readonly timeProvider: TimeProvider;
  readonly storage: VersionedStateStoragePort;
  readonly scheduler: SchedulerPort;
  readonly onSessionCompleted?: (session: ActivitySessionRecord) => void;
  readonly tickIntervalMs?: number;
  readonly backgroundTickIntervalMs?: number;
}

export interface StopwatchController extends ExternalStore<StopwatchViewState> {
  start(): void;
  pause(): void;
  toggleStartPause(): void;
  lap(): void;
  reset(): void;
  syncNow(): void;
  acquireHighFrequency(): () => void;
  restoreState(nextState: StopwatchState): void;
  dispose(): void;
}

function buildViewState(
  state: StopwatchState,
  nowMs: TimestampMs,
  lastStorageError: string | null,
): StopwatchViewState {
  return {
    state,
    snapshot: getStopwatchSnapshot(state, nowMs),
    nowMs,
    lastStorageError,
  };
}

export function createStopwatchController(
  deps: StopwatchControllerDeps,
): StopwatchController {
  const {
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted,
    tickIntervalMs = 50,
    backgroundTickIntervalMs = 1_000,
  } = deps;

  const loaded = storage.readVersioned(
    STORAGE_KEYS.stopwatch,
    validateStopwatchState,
  );
  const initialDomainState =
    loaded.ok && loaded.value !== null
      ? loaded.value
      : createInitialStopwatchState();
  const initialError = loaded.ok ? null : loaded.error.message;

  const store = createExternalStore<StopwatchViewState>(
    buildViewState(initialDomainState, timeProvider.now(), initialError),
  );

  let subscriberCount = 0;
  let highFrequencyConsumers = 0;
  let stopTick: (() => void) | null = null;
  let activeTickIntervalMs: number | null = null;
  let disposed = false;

  const refreshView = (): void => {
    const current = store.getSnapshot();
    const nowMs = timeProvider.now();
    store.setState(
      buildViewState(current.state, nowMs, current.lastStorageError),
    );
  };

  const syncTicker = (status: StopwatchState['status']): void => {
    if (disposed) {
      return;
    }
    // Stopwatch never drifts because elapsed is timestamp-derived; only tick UI while subscribed and running.
    // Use 50ms centisecond ticks only when a high-frequency view (StopwatchPage) is active;
    // otherwise tick at 1,000ms for background seconds-only indicators.
    const shouldTick = status === 'running' && subscriberCount > 0;
    if (!shouldTick) {
      if (stopTick !== null) {
        stopTick();
        stopTick = null;
        activeTickIntervalMs = null;
      }
      return;
    }

    const desiredIntervalMs =
      highFrequencyConsumers > 0 ? tickIntervalMs : backgroundTickIntervalMs;
    if (stopTick !== null && activeTickIntervalMs === desiredIntervalMs) {
      return;
    }
    if (stopTick !== null) {
      stopTick();
    }
    activeTickIntervalMs = desiredIntervalMs;
    stopTick = scheduler.every(desiredIntervalMs, refreshView);
  };

  const persist = (stateToSave: StopwatchState): string | null => {
    const writeResult = storage.writeVersioned(
      STORAGE_KEYS.stopwatch,
      stateToSave,
    );
    return writeResult.ok ? null : writeResult.error.message;
  };

  const dispatch = (action: StopwatchAction): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reduceStopwatch(current.state, action, nowMs);
    const nextError =
      result.state !== current.state
        ? persist(result.state)
        : current.lastStorageError;

    store.setState(buildViewState(result.state, nowMs, nextError));
    syncTicker(result.state.status);

    if (result.completedSession !== undefined) {
      onSessionCompleted?.(result.completedSession);
    }
  };

  const stopVisibility = scheduler.onPageVisible(() => {
    if (store.getSnapshot().state.status === 'running' && subscriberCount > 0) {
      refreshView();
    }
  });

  return {
    subscribe(listener: StoreListener): () => void {
      const unsubscribe = store.subscribe(listener);
      subscriberCount += 1;
      if (
        subscriberCount === 1 &&
        store.getSnapshot().state.status === 'running'
      ) {
        refreshView();
      }
      syncTicker(store.getSnapshot().state.status);

      return () => {
        unsubscribe();
        subscriberCount = Math.max(0, subscriberCount - 1);
        syncTicker(store.getSnapshot().state.status);
      };
    },
    getSnapshot: store.getSnapshot,

    start(): void {
      dispatch({ type: 'START' });
    },

    pause(): void {
      dispatch({ type: 'PAUSE' });
    },

    toggleStartPause(): void {
      dispatch({ type: 'TOGGLE_START_PAUSE' });
    },

    lap(): void {
      dispatch({ type: 'LAP' });
    },

    reset(): void {
      dispatch({ type: 'RESET' });
    },

    syncNow(): void {
      refreshView();
    },

    acquireHighFrequency(): () => void {
      highFrequencyConsumers += 1;
      const status = store.getSnapshot().state.status;
      if (highFrequencyConsumers === 1 && status === 'running') {
        refreshView();
      }
      syncTicker(status);

      let released = false;
      return () => {
        if (released) {
          return;
        }
        released = true;
        highFrequencyConsumers = Math.max(0, highFrequencyConsumers - 1);
        syncTicker(store.getSnapshot().state.status);
      };
    },

    restoreState(nextState: StopwatchState): void {
      const nowMs = timeProvider.now();
      const nextError = persist(nextState);
      store.setState(buildViewState(nextState, nowMs, nextError));
      syncTicker(nextState.status);
    },

    dispose(): void {
      disposed = true;
      if (stopTick !== null) {
        stopTick();
        stopTick = null;
        activeTickIntervalMs = null;
      }
      stopVisibility();
    },
  };
}
