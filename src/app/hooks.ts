import { useSyncExternalStore } from 'react';
import type {
  AlarmController,
  AlarmViewState,
  AppShellController,
  AppShellState,
  PomodoroController,
  PomodoroViewState,
  StatisticsController,
  StatisticsViewState,
  StopwatchController,
  StopwatchViewState,
  TimerController,
  TimerViewState,
  WorldClockController,
  WorldClockViewState,
} from '../application';

export function useAppShell(controller: AppShellController): AppShellState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

export function useWorldClock(
  controller: WorldClockController,
): WorldClockViewState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

export function useTimer(controller: TimerController): TimerViewState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

export function usePomodoro(
  controller: PomodoroController,
): PomodoroViewState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

export function useStopwatch(
  controller: StopwatchController,
): StopwatchViewState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

export function useAlarm(controller: AlarmController): AlarmViewState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}

export function useStatistics(
  controller: StatisticsController,
): StatisticsViewState {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}
