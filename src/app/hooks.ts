import { useSyncExternalStore } from 'react';
import type { AppShellController, AppShellState } from '../application';

export function useAppShell(controller: AppShellController): AppShellState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}
