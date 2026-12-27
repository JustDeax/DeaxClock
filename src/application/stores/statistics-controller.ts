import {
  aggregateStatistics,
  type ActivitySessionRecord,
  type Result,
  type StatisticsRange,
  type StatisticsSummary,
  type TimeProvider,
} from '../../domain';
import type { SessionRepository, StorageError } from '../ports';
import { createExternalStore, type ExternalStore } from './external-store';

export interface StatisticsViewState {
  readonly loading: boolean;
  readonly range: StatisticsRange;
  readonly sessions: readonly ActivitySessionRecord[];
  readonly summary: StatisticsSummary;
  readonly lastError: string | null;
}

export interface StatisticsControllerDeps {
  readonly sessionRepository: SessionRepository;
  readonly timeProvider: TimeProvider;
  readonly initialRange?: StatisticsRange;
}

export interface StatisticsController
  extends ExternalStore<StatisticsViewState> {
  hydrate(): Promise<void>;
  setRange(range: StatisticsRange): void;
  recordSession(session: ActivitySessionRecord): Promise<void>;
  replaceSessions(
    sessions: readonly ActivitySessionRecord[],
  ): Promise<Result<void, StorageError>>;
  deleteSession(id: string): Promise<void>;
  clearAll(): Promise<void>;
  refreshSummary(): void;
}

function sortSessions(
  sessions: readonly ActivitySessionRecord[],
): readonly ActivitySessionRecord[] {
  return [...sessions].sort((a, b) => a.endedAt - b.endedAt);
}

export function createStatisticsController(
  deps: StatisticsControllerDeps,
): StatisticsController {
  const { sessionRepository, timeProvider, initialRange = 'week' } = deps;

  const store = createExternalStore<StatisticsViewState>({
    loading: true,
    range: initialRange,
    sessions: [],
    summary: aggregateStatistics([], initialRange, timeProvider.now()),
    lastError: null,
  });

  const updateWithSessions = (
    sessions: readonly ActivitySessionRecord[],
    range: StatisticsRange,
    loading: boolean,
    lastError: string | null,
  ): void => {
    const sorted = sortSessions(sessions);
    store.setState({
      loading,
      range,
      sessions: sorted,
      summary: aggregateStatistics(sorted, range, timeProvider.now()),
      lastError,
    });
  };

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,

    async hydrate(): Promise<void> {
      const current = store.getSnapshot();
      store.setState({ ...current, loading: true });

      const result = await sessionRepository.getAll();
      const latest = store.getSnapshot();
      if (!result.ok) {
        updateWithSessions(
          latest.sessions,
          latest.range,
          false,
          result.error.message,
        );
        return;
      }

      // Merge any sessions recorded before hydrate finished
      const byId = new Map<string, ActivitySessionRecord>();
      for (const item of result.value) {
        byId.set(item.id, item);
      }
      for (const item of latest.sessions) {
        byId.set(item.id, item);
      }
      updateWithSessions([...byId.values()], latest.range, false, null);
    },

    setRange(range: StatisticsRange): void {
      const current = store.getSnapshot();
      if (current.range === range) {
        return;
      }
      updateWithSessions(
        current.sessions,
        range,
        current.loading,
        current.lastError,
      );
    },

    async recordSession(session: ActivitySessionRecord): Promise<void> {
      const current = store.getSnapshot();
      const withoutDup = current.sessions.filter((s) => s.id !== session.id);
      const nextSessions = [...withoutDup, session];

      // Optimistically update reactive statistics immediately
      updateWithSessions(nextSessions, current.range, current.loading, null);

      const saveResult = await sessionRepository.save(session);
      if (!saveResult.ok) {
        const latest = store.getSnapshot();
        store.setState({
          ...latest,
          lastError: saveResult.error.message,
        });
      }
    },

    async replaceSessions(
      sessions: readonly ActivitySessionRecord[],
    ): Promise<Result<void, StorageError>> {
      const current = store.getSnapshot();
      const replaceResult = await sessionRepository.replaceAll(sessions);
      if (!replaceResult.ok) {
        store.setState({
          ...current,
          lastError: replaceResult.error.message,
        });
        return replaceResult;
      }
      updateWithSessions(sessions, current.range, false, null);
      return replaceResult;
    },

    async deleteSession(id: string): Promise<void> {
      const current = store.getSnapshot();
      const nextSessions = current.sessions.filter((s) => s.id !== id);
      updateWithSessions(nextSessions, current.range, current.loading, null);

      const deleteResult = await sessionRepository.delete(id);
      if (!deleteResult.ok) {
        const latest = store.getSnapshot();
        store.setState({
          ...latest,
          lastError: deleteResult.error.message,
        });
      }
    },

    async clearAll(): Promise<void> {
      const current = store.getSnapshot();
      const clearResult = await sessionRepository.clear();
      updateWithSessions(
        [],
        current.range,
        false,
        clearResult.ok ? null : clearResult.error.message,
      );
    },

    refreshSummary(): void {
      const current = store.getSnapshot();
      updateWithSessions(
        current.sessions,
        current.range,
        current.loading,
        current.lastError,
      );
    },
  };
}
