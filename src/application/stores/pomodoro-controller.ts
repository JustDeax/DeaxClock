import {
  createInitialPomodoroState,
  getPomodoroSnapshot,
  reducePomodoro,
  validatePomodoroState,
  type ActivitySessionRecord,
  type PomodoroAction,
  type PomodoroConfig,
  type PomodoroPhase,
  type PomodoroSnapshot,
  type PomodoroState,
  type TimeProvider,
  type TimestampMs,
} from '../../domain';
import type { SchedulerPort, VersionedStateStoragePort } from '../ports';
import { createExternalStore, type ExternalStore } from './external-store';
import { STORAGE_KEYS } from './storage-keys';

export interface PomodoroViewState {
  readonly state: PomodoroState;
  readonly snapshot: PomodoroSnapshot;
  readonly nowMs: TimestampMs;
  readonly lastStorageError: string | null;
}

export interface PomodoroPhaseCompletedEvent {
  readonly completedPhase: PomodoroPhase;
  readonly nextPhase: PomodoroPhase;
}

export interface PomodoroControllerDeps {
  readonly timeProvider: TimeProvider;
  readonly storage: VersionedStateStoragePort;
  readonly scheduler: SchedulerPort;
  readonly onSessionCompleted?: (session: ActivitySessionRecord) => void;
  readonly onPhaseCompleted?: (event: PomodoroPhaseCompletedEvent) => void;
  readonly onStopAlertAudio?: () => void;
  readonly onUserAudioInteraction?: () => void;
  readonly tickIntervalMs?: number;
}

export interface PomodoroController extends ExternalStore<PomodoroViewState> {
  updateConfig(patch: Partial<PomodoroConfig>): void;
  start(): void;
  pause(): void;
  toggleStartPause(): void;
  nextPhase(): void;
  resetPhase(): void;
  resetAll(): void;
  syncNow(): void;
  restoreState(nextState: PomodoroState): void;
  dispose(): void;
}

function buildViewState(
  state: PomodoroState,
  nowMs: TimestampMs,
  lastStorageError: string | null,
): PomodoroViewState {
  return {
    state,
    snapshot: getPomodoroSnapshot(state, nowMs),
    nowMs,
    lastStorageError,
  };
}

export function createPomodoroController(
  deps: PomodoroControllerDeps,
): PomodoroController {
  const {
    timeProvider,
    storage,
    scheduler,
    onSessionCompleted,
    onPhaseCompleted,
    onStopAlertAudio,
    onUserAudioInteraction,
    tickIntervalMs = 200,
  } = deps;

  const loaded = storage.readVersioned(
    STORAGE_KEYS.pomodoro,
    validatePomodoroState,
  );
  let domainState =
    loaded.ok && loaded.value !== null
      ? loaded.value
      : createInitialPomodoroState();
  let storageError: string | null = loaded.ok ? null : loaded.error.message;

  const initialNow = timeProvider.now();
  const rehydrateResult = reducePomodoro(
    domainState,
    { type: 'TICK' },
    initialNow,
  );
  domainState = rehydrateResult.state;

  const store = createExternalStore<PomodoroViewState>(
    buildViewState(domainState, initialNow, storageError),
  );

  let stopTick: (() => void) | null = null;
  let disposed = false;

  const persist = (stateToSave: PomodoroState): string | null => {
    const writeResult = storage.writeVersioned(
      STORAGE_KEYS.pomodoro,
      stateToSave,
    );
    return writeResult.ok ? null : writeResult.error.message;
  };

  const syncTicker = (stateToCheck: PomodoroState): void => {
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
    nextState: PomodoroState,
    completedPhase: PomodoroPhase | undefined,
    completedSession: ActivitySessionRecord | undefined,
  ): void => {
    if (completedSession !== undefined) {
      onSessionCompleted?.(completedSession);
    }
    if (completedPhase !== undefined) {
      onPhaseCompleted?.({
        completedPhase,
        nextPhase: nextState.phase,
      });
    }
  };

  const tickInternal = (): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reducePomodoro(current.state, { type: 'TICK' }, nowMs);
    let nextError = current.lastStorageError;

    if (result.state !== current.state) {
      nextError = persist(result.state);
    }

    store.setState(buildViewState(result.state, nowMs, nextError));
    syncTicker(result.state);

    if (result.phaseCompleted) {
      emitCompletionSideEffects(
        result.state,
        result.completedPhase,
        result.completedSession,
      );
    }
  };

  const dispatch = (action: PomodoroAction): void => {
    const nowMs = timeProvider.now();
    const current = store.getSnapshot();
    const result = reducePomodoro(current.state, action, nowMs);
    const nextError =
      result.state !== current.state
        ? persist(result.state)
        : current.lastStorageError;

    store.setState(buildViewState(result.state, nowMs, nextError));
    syncTicker(result.state);

    if (result.phaseCompleted) {
      emitCompletionSideEffects(
        result.state,
        result.completedPhase,
        result.completedSession,
      );
    }
  };

  if (rehydrateResult.phaseCompleted) {
    storageError = persist(domainState);
    store.setState(buildViewState(domainState, initialNow, storageError));
    emitCompletionSideEffects(
      domainState,
      rehydrateResult.completedPhase,
      rehydrateResult.completedSession,
    );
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

    updateConfig(patch: Partial<PomodoroConfig>): void {
      dispatch({ type: 'UPDATE_CONFIG', patch });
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

    nextPhase(): void {
      onStopAlertAudio?.();
      dispatch({ type: 'NEXT_PHASE' });
    },

    resetPhase(): void {
      onStopAlertAudio?.();
      dispatch({ type: 'RESET_PHASE' });
    },

    resetAll(): void {
      onStopAlertAudio?.();
      dispatch({ type: 'RESET_ALL' });
    },

    syncNow(): void {
      tickInternal();
    },

    restoreState(nextState: PomodoroState): void {
      onStopAlertAudio?.();
      const nowMs = timeProvider.now();
      const synced = reducePomodoro(nextState, { type: 'TICK' }, nowMs);
      const nextError = persist(synced.state);
      store.setState(buildViewState(synced.state, nowMs, nextError));
      syncTicker(synced.state);
      if (synced.phaseCompleted) {
        emitCompletionSideEffects(
          synced.state,
          synced.completedPhase,
          synced.completedSession,
        );
      }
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
