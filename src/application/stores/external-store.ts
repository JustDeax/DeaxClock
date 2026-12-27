export type StoreListener = () => void;

export interface ExternalStore<TState> {
  readonly subscribe: (listener: StoreListener) => () => void;
  readonly getSnapshot: () => TState;
}

export interface MutableExternalStore<TState> extends ExternalStore<TState> {
  readonly setState: (nextState: TState) => void;
  readonly updateState: (updater: (current: TState) => TState) => void;
}

export function createExternalStore<TState>(
  initialState: TState,
): MutableExternalStore<TState> {
  let state = initialState;
  const listeners = new Set<StoreListener>();

  const emit = (): void => {
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    subscribe: (listener: StoreListener): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): TState => state,
    setState: (nextState: TState): void => {
      if (Object.is(state, nextState)) {
        return;
      }
      state = nextState;
      emit();
    },
    updateState: (updater: (current: TState) => TState): void => {
      const nextState = updater(state);
      if (Object.is(state, nextState)) {
        return;
      }
      state = nextState;
      emit();
    },
  };
}
