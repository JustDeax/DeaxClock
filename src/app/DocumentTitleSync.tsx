import { useEffect, useSyncExternalStore } from 'react';
import {
  durationPartsToMs,
  formatAlarmTime,
  formatDurationHms,
  localizeBuiltInTimerLabel,
  t,
  type AlarmController,
  type AppLocale,
  type AppShellController,
  type PomodoroController,
  type PomodoroPhase,
  type TimerController,
} from '../application';

export interface DocumentTitleSyncProps {
  readonly appShell: AppShellController;
  readonly timer: TimerController;
  readonly pomodoro: PomodoroController;
  readonly alarm: AlarmController;
}

function shortPhaseLabel(locale: AppLocale, phase: PomodoroPhase): string {
  switch (phase) {
    case 'work':
      return t(locale, 'pomodoro.phase.work');
    case 'short-break':
      return t(locale, 'pomodoro.phase.shortBreakShort');
    case 'long-break':
      return t(locale, 'pomodoro.phase.longBreak');
  }
}

function selectAlarmTitle(
  alarm: AlarmController,
  locale: AppLocale,
): string | null {
  const { ringingAlarm } = alarm.getSnapshot();
  if (ringingAlarm === null) {
    return null;
  }
  const app = t(locale, 'common.appName');
  const time = formatAlarmTime(ringingAlarm.hours, ringingAlarm.minutes);
  return ringingAlarm.label.length > 0
    ? t(locale, 'title.alarmWithLabel', { time, label: ringingAlarm.label, app })
    : t(locale, 'title.alarm', { time, app });
}

function selectTimerTitle(
  timer: TimerController,
  locale: AppLocale,
): string | null {
  const { state, snapshot } = timer.getSnapshot();
  if (state.status === 'idle') {
    return null;
  }
  const app = t(locale, 'common.appName');
  const localizedLabel = localizeBuiltInTimerLabel(locale, state.activeLabel);
  if (state.status === 'finished') {
    return localizedLabel !== null && localizedLabel.length > 0
      ? t(locale, 'title.timerDoneWithLabel', { label: localizedLabel, app })
      : t(locale, 'title.timerDone', { app });
  }

  const formatted = formatDurationHms(durationPartsToMs(snapshot.displayParts));
  const compact =
    snapshot.displayParts.hours === 0 ? formatted.slice(3) : formatted;

  if (state.status === 'paused') {
    return t(locale, 'title.timerPaused', { time: compact, app });
  }
  return localizedLabel !== null && localizedLabel.length > 0
    ? t(locale, 'title.timerRunningWithLabel', {
        time: compact,
        label: localizedLabel,
        app,
      })
    : t(locale, 'title.timerRunning', { time: compact, app });
}

function selectPomodoroTitle(
  pomodoro: PomodoroController,
  locale: AppLocale,
): string | null {
  const { state, snapshot } = pomodoro.getSnapshot();
  if (state.status === 'idle') {
    return null;
  }

  const app = t(locale, 'common.appName');
  const formatted = formatDurationHms(durationPartsToMs(snapshot.displayParts));
  const compact =
    snapshot.displayParts.hours === 0 ? formatted.slice(3) : formatted;
  const phase = shortPhaseLabel(locale, state.phase);

  if (state.status === 'paused') {
    return t(locale, 'title.pomodoroPaused', { time: compact, phase, app });
  }
  return t(locale, 'title.pomodoroRunning', { time: compact, phase, app });
}

export function DocumentTitleSync({
  appShell,
  timer,
  pomodoro,
  alarm,
}: DocumentTitleSyncProps) {
  const locale = useSyncExternalStore(
    appShell.subscribe,
    () => appShell.getSnapshot().settings.locale,
  );
  const alarmTitle = useSyncExternalStore(
    alarm.subscribe,
    () => selectAlarmTitle(alarm, locale),
  );
  const timerTitle = useSyncExternalStore(
    timer.subscribe,
    () => selectTimerTitle(timer, locale),
  );
  const pomodoroTitle = useSyncExternalStore(
    pomodoro.subscribe,
    () => selectPomodoroTitle(pomodoro, locale),
  );

  const defaultTitle = t(locale, 'common.appName');
  const nextTitle = alarmTitle ?? timerTitle ?? pomodoroTitle ?? defaultTitle;

  useEffect(() => {
    document.title = nextTitle;
    return () => {
      document.title = defaultTitle;
    };
  }, [nextTitle, defaultTitle]);

  return null;
}
