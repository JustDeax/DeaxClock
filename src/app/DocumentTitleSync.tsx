import { useEffect, useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatAlarmTime,
  formatDurationHms,
  type AlarmController,
  type PomodoroController,
  type PomodoroPhase,
  type TimerController,
} from '../application';

export interface DocumentTitleSyncProps {
  readonly timer: TimerController;
  readonly pomodoro: PomodoroController;
  readonly alarm: AlarmController;
}

const DEFAULT_TITLE = 'Deax Clock';

function shortPhaseLabel(phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return 'Work';
    case 'short-break':
      return 'Break';
    case 'long-break':
      return 'Long Break';
  }
}

function selectAlarmTitle(alarm: AlarmController): string | null {
  const { ringingAlarm } = alarm.getSnapshot();
  if (ringingAlarm === null) {
    return null;
  }
  const time = formatAlarmTime(ringingAlarm.hours, ringingAlarm.minutes);
  return ringingAlarm.label.length > 0
    ? `Alarm ${time} · ${ringingAlarm.label} — ${DEFAULT_TITLE}`
    : `Alarm ${time} — ${DEFAULT_TITLE}`;
}

function selectTimerTitle(timer: TimerController): string | null {
  const { state, snapshot } = timer.getSnapshot();
  if (state.status === 'idle') {
    return null;
  }
  if (state.status === 'finished') {
    return state.activeLabel !== null && state.activeLabel.length > 0
      ? `Done: ${state.activeLabel} — ${DEFAULT_TITLE}`
      : `Time's up! — ${DEFAULT_TITLE}`;
  }

  const formatted = formatDurationHms(durationPartsToMs(snapshot.displayParts));
  const compact =
    snapshot.displayParts.hours === 0 ? formatted.slice(3) : formatted;

  if (state.status === 'paused') {
    return `Paused ${compact} — ${DEFAULT_TITLE}`;
  }
  return state.activeLabel !== null && state.activeLabel.length > 0
    ? `${compact} · ${state.activeLabel} — ${DEFAULT_TITLE}`
    : `${compact} — ${DEFAULT_TITLE}`;
}

function selectPomodoroTitle(pomodoro: PomodoroController): string | null {
  const { state, snapshot } = pomodoro.getSnapshot();
  if (state.status === 'idle') {
    return null;
  }

  const formatted = formatDurationHms(durationPartsToMs(snapshot.displayParts));
  const compact =
    snapshot.displayParts.hours === 0 ? formatted.slice(3) : formatted;
  const phase = shortPhaseLabel(state.phase);

  if (state.status === 'paused') {
    return `Paused ${compact} · ${phase} — ${DEFAULT_TITLE}`;
  }
  return `${compact} · ${phase} — ${DEFAULT_TITLE}`;
}

export function DocumentTitleSync({
  timer,
  pomodoro,
  alarm,
}: DocumentTitleSyncProps) {
  const alarmTitle = useSyncExternalStore(
    alarm.subscribe,
    () => selectAlarmTitle(alarm),
  );
  const timerTitle = useSyncExternalStore(
    timer.subscribe,
    () => selectTimerTitle(timer),
  );
  const pomodoroTitle = useSyncExternalStore(
    pomodoro.subscribe,
    () => selectPomodoroTitle(pomodoro),
  );

  const nextTitle = alarmTitle ?? timerTitle ?? pomodoroTitle ?? DEFAULT_TITLE;

  useEffect(() => {
    document.title = nextTitle;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [nextTitle]);

  return null;
}
