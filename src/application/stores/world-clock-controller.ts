import {
  createInitialWorldClockState,
  getWorldClockSnapshots,
  reduceWorldClock,
  validateWorldClockState,
  type AppLocale,
  type CityDefinition,
  type TimeProvider,
  type TimestampMs,
  type WorldClockAction,
  type WorldClockItem,
  type WorldClockSnapshot,
  type WorldClockState,
} from '../../domain';
import type { SchedulerPort, VersionedStateStoragePort } from '../ports';
import {
  createExternalStore,
  type ExternalStore,
  type StoreListener,
} from './external-store';
import { STORAGE_KEYS } from './storage-keys';

export interface WorldClockViewState {
  readonly state: WorldClockState;
  readonly snapshots: readonly WorldClockSnapshot[];
  readonly localTimeZone: string;
  readonly nowMs: TimestampMs;
  readonly lastStorageError: string | null;
}

export interface WorldClockControllerDeps {
  readonly timeProvider: TimeProvider;
  readonly storage: VersionedStateStoragePort;
  readonly scheduler: SchedulerPort;
  readonly getLocale?: () => AppLocale;
  readonly tickIntervalMs?: number;
}

export interface WorldClockController
  extends ExternalStore<WorldClockViewState> {
  addCity(city: CityDefinition): void;
  removeClock(id: string): void;
  reorderClocks(orderedIds: readonly string[]): void;
  syncNow(): void;
  restoreItems(items: readonly WorldClockItem[]): void;
  dispose(): void;
}

function buildViewState(
  state: WorldClockState,
  nowMs: TimestampMs,
  localTimeZone: string,
  locale: AppLocale,
  lastStorageError: string | null,
): WorldClockViewState {
  const snapshots = getWorldClockSnapshots(
    state.items,
    nowMs,
    localTimeZone,
    locale,
  );
  return {
    state,
    snapshots,
    localTimeZone,
    nowMs,
    lastStorageError,
  };
}

export function createWorldClockController(
  deps: WorldClockControllerDeps,
): WorldClockController {
  const {
    timeProvider,
    storage,
    scheduler,
    getLocale,
    tickIntervalMs = 1_000,
  } = deps;
  const readLocale = (): AppLocale => getLocale?.() ?? 'en';

  const localTz = timeProvider.getLocalTimeZone();
  const loaded = storage.readVersioned(
    STORAGE_KEYS.worldClock,
    validateWorldClockState,
  );

  let initialDomainState =
    loaded.ok && loaded.value !== null
      ? reduceWorldClock(loaded.value, {
          type: 'SYNC_LOCAL_TIMEZONE',
          timeZone: localTz,
        })
      : createInitialWorldClockState(localTz);

  const initialError = loaded.ok ? null : loaded.error.message;

  const store = createExternalStore<WorldClockViewState>(
    buildViewState(
      initialDomainState,
      timeProvider.now(),
      localTz,
      readLocale(),
      initialError,
    ),
  );

  let subscriberCount = 0;
  let stopTick: (() => void) | null = null;
  let disposed = false;

  const refreshClock = (): void => {
    const current = store.getSnapshot();
    const currentLocalTz = timeProvider.getLocalTimeZone();
    const syncedState = reduceWorldClock(current.state, {
      type: 'SYNC_LOCAL_TIMEZONE',
      timeZone: currentLocalTz,
    });
    store.setState(
      buildViewState(
        syncedState,
        timeProvider.now(),
        currentLocalTz,
        readLocale(),
        current.lastStorageError,
      ),
    );
  };

  const ensureTicker = (): void => {
    if (disposed) {
      return;
    }
    if (subscriberCount > 0 && stopTick === null) {
      stopTick = scheduler.every(tickIntervalMs, refreshClock);
    } else if (subscriberCount === 0 && stopTick !== null) {
      stopTick();
      stopTick = null;
    }
  };

  const stopVisibility = scheduler.onPageVisible(() => {
    if (subscriberCount > 0) {
      refreshClock();
    }
  });

  const dispatch = (action: WorldClockAction): void => {
    const current = store.getSnapshot();
    const nextDomain = reduceWorldClock(current.state, action);
    if (nextDomain === current.state) {
      return;
    }
    const writeResult = storage.writeVersioned(
      STORAGE_KEYS.worldClock,
      nextDomain,
    );
    initialDomainState = nextDomain;
    store.setState(
      buildViewState(
        initialDomainState,
        timeProvider.now(),
        timeProvider.getLocalTimeZone(),
        readLocale(),
        writeResult.ok ? null : writeResult.error.message,
      ),
    );
  };

  return {
    subscribe(listener: StoreListener): () => void {
      const unsubscribe = store.subscribe(listener);
      subscriberCount += 1;
      if (subscriberCount === 1) {
        refreshClock();
      }
      ensureTicker();
      return () => {
        unsubscribe();
        subscriberCount = Math.max(0, subscriberCount - 1);
        ensureTicker();
      };
    },
    getSnapshot: store.getSnapshot,

    addCity(city: CityDefinition): void {
      dispatch({ type: 'ADD_CITY', city });
    },

    removeClock(id: string): void {
      dispatch({ type: 'REMOVE_CLOCK', id });
    },

    reorderClocks(orderedIds: readonly string[]): void {
      dispatch({ type: 'REORDER_CLOCKS', orderedIds });
    },

    syncNow(): void {
      refreshClock();
    },

    restoreItems(items: readonly WorldClockItem[]): void {
      const nextState: WorldClockState = {
        schemaVersion: store.getSnapshot().state.schemaVersion,
        items,
      };
      dispatch({ type: 'RESTORE', state: nextState });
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
