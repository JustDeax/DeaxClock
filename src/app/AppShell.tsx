import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  type ExternalStore,
  type TabId,
} from '../application';
import {
  AlarmPage,
  BackupWindow,
  PomodoroPage,
  SettingsWindow,
  StatisticsWindow,
  StopwatchPage,
  TimerPage,
  WorldClockPage,
} from '../features';
import {
  AlarmIcon,
  FloatingNavigation,
  GlobeIcon,
  HourglassIcon,
  IconButton,
  MoonIcon,
  PomodoroIcon,
  SettingsIcon,
  StatsIcon,
  StopwatchIcon,
  SunIcon,
  TransferIcon,
  type NavigationItem,
} from '../ui';
import type { AppContainer } from './container';
import { useAppShell } from './hooks';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

export interface AppShellProps {
  readonly container: AppContainer;
}

const TAB_TITLES: Readonly<Record<TabId, string>> = {
  'world-clock': 'World Clock',
  timer: 'Timer',
  pomodoro: 'Pomodoro',
  stopwatch: 'Stopwatch',
  alarm: 'Alarm',
};

interface NavBadgeProps<TState> {
  readonly store: ExternalStore<TState>;
  readonly selectVisible: (state: TState) => boolean;
}

function NavRunningBadge<TState>({
  store,
  selectVisible,
}: NavBadgeProps<TState>) {
  const visible = useSyncExternalStore(
    store.subscribe,
    () => selectVisible(store.getSnapshot()),
  );

  if (!visible) {
    return null;
  }

  return <span aria-hidden="true" className="md-nav-badge" />;
}

interface GlobalStatusChipProps {
  readonly container: AppContainer;
  readonly activeTab: TabId;
  readonly onSelectTab: (tab: TabId) => void;
}

function compactHms(hours: number, minutes: number, seconds: number): string {
  const full = formatDurationHms(durationPartsToMs({ hours, minutes, seconds }));
  return hours === 0 ? full.slice(3) : full;
}

function GlobalStatusChip({
  container,
  activeTab,
  onSelectTab,
}: GlobalStatusChipProps) {
  const timerLabel = useSyncExternalStore(container.timer.subscribe, () => {
    const view = container.timer.getSnapshot();
    if (view.state.status !== 'running') {
      return null;
    }
    const { hours, minutes, seconds } = view.snapshot.displayParts;
    return `Timer ${compactHms(hours, minutes, seconds)}`;
  });

  const pomodoroLabel = useSyncExternalStore(container.pomodoro.subscribe, () => {
    const view = container.pomodoro.getSnapshot();
    if (view.state.status !== 'running') {
      return null;
    }
    const { hours, minutes, seconds } = view.snapshot.displayParts;
    const prefix = view.state.phase === 'work' ? 'Focus' : 'Break';
    return `${prefix} ${compactHms(hours, minutes, seconds)}`;
  });

  const stopwatchLabel = useSyncExternalStore(
    container.stopwatch.subscribe,
    () => {
      const view = container.stopwatch.getSnapshot();
      if (view.state.status !== 'running') {
        return null;
      }
      const { hours, minutes, seconds } = view.snapshot.formatted;
      return `Stopwatch ${compactHms(hours, minutes, seconds)}`;
    },
  );

  let targetTab: TabId | null = null;
  let label: string | null = null;

  if (timerLabel !== null && activeTab !== 'timer') {
    targetTab = 'timer';
    label = timerLabel;
  } else if (pomodoroLabel !== null && activeTab !== 'pomodoro') {
    targetTab = 'pomodoro';
    label = pomodoroLabel;
  } else if (stopwatchLabel !== null && activeTab !== 'stopwatch') {
    targetTab = 'stopwatch';
    label = stopwatchLabel;
  }

  if (targetTab === null || label === null) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        onSelectTab(targetTab);
      }}
      title={`Jump to ${TAB_TITLES[targetTab]}`}
      className="md-status-chip"
    >
      <span aria-hidden="true" className="md-status-chip__dot" />
      <span className="md-tabular-nums">{label}</span>
    </button>
  );
}

function renderActiveTab(tab: TabId, container: AppContainer): ReactNode {
  switch (tab) {
    case 'world-clock':
      return <WorldClockPage controller={container.worldClock} />;
    case 'timer':
      return <TimerPage controller={container.timer} />;
    case 'pomodoro':
      return <PomodoroPage controller={container.pomodoro} />;
    case 'stopwatch':
      return <StopwatchPage controller={container.stopwatch} />;
    case 'alarm':
      return (
        <AlarmPage
          controller={container.alarm}
          alertService={container.alertService}
        />
      );
  }
}

export function AppShell({ container }: AppShellProps) {
  const controller = container.appShell;
  const state = useAppShell(controller);
  useKeyboardShortcuts(controller);

  const navItems: readonly NavigationItem<TabId>[] = useMemo(
    () => [
      {
        id: 'world-clock',
        label: 'World Clock',
        shortLabel: 'World',
        icon: <GlobeIcon size={22} />,
      },
      {
        id: 'timer',
        label: 'Timer',
        icon: <HourglassIcon size={22} />,
        badge: (
          <NavRunningBadge
            store={container.timer}
            selectVisible={(v) => v.state.status === 'running'}
          />
        ),
      },
      {
        id: 'pomodoro',
        label: 'Pomodoro',
        shortLabel: 'Focus',
        icon: <PomodoroIcon size={22} />,
        badge: (
          <NavRunningBadge
            store={container.pomodoro}
            selectVisible={(v) => v.state.status === 'running'}
          />
        ),
      },
      {
        id: 'stopwatch',
        label: 'Stopwatch',
        shortLabel: 'Watch',
        icon: <StopwatchIcon size={22} />,
        badge: (
          <NavRunningBadge
            store={container.stopwatch}
            selectVisible={(v) => v.state.status === 'running'}
          />
        ),
      },
      {
        id: 'alarm',
        label: 'Alarm',
        icon: <AlarmIcon size={22} />,
        badge: (
          <NavRunningBadge
            store={container.alarm}
            selectVisible={(v) =>
              v.ringingAlarm !== null ||
              v.state.items.some((item) => item.status !== 'off')
            }
          />
        ),
      },
    ],
    [container.alarm, container.pomodoro, container.stopwatch, container.timer],
  );

  const { activeTab, activePanel, settings, resolvedTheme } = state;

  return (
    <div className="md-app-shell" data-dock={settings.navPosition}>
      {/* Seamless M3 Expressive Navigation Rail / Bar */}
      <FloatingNavigation
        items={navItems}
        activeId={activeTab}
        onSelect={(tab) => {
          controller.setActiveTab(tab);
        }}
        position={settings.navPosition}
        ariaLabel="Clock sections"
      />

      {/* Main Workspace (Top Bar + Independent Scrollable Stage) */}
      <div className="md-workspace">
        <header className="md-top-bar">
          <div className="md-view-title">
            <span className="truncate">{TAB_TITLES[activeTab]}</span>
            <GlobalStatusChip
              container={container}
              activeTab={activeTab}
              onSelectTab={(tab) => {
                controller.setActiveTab(tab);
              }}
            />
          </div>

          {/* Clean 44x44 Circular Icon Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <IconButton
              icon={
                resolvedTheme === 'dark' ? (
                  <SunIcon size={20} />
                ) : (
                  <MoonIcon size={20} />
                )
              }
              label={
                resolvedTheme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              variant="standard"
              size="md"
              onClick={() => {
                controller.setThemeMode(
                  resolvedTheme === 'dark' ? 'light' : 'dark',
                );
              }}
            />

            <IconButton
              icon={<StatsIcon size={20} />}
              label="Statistics"
              variant="standard"
              size="md"
              selected={activePanel === 'statistics'}
              onClick={() => {
                controller.togglePanel('statistics');
              }}
            />

            <IconButton
              icon={<TransferIcon size={20} />}
              label="Export / Import"
              variant="standard"
              size="md"
              selected={activePanel === 'backup'}
              onClick={() => {
                controller.togglePanel('backup');
              }}
            />

            <IconButton
              icon={<SettingsIcon size={20} />}
              label="Settings"
              variant="tonal"
              size="md"
              selected={activePanel === 'settings'}
              onClick={() => {
                controller.togglePanel('settings');
              }}
            />
          </div>
        </header>

        <main className="md-stage">
          <div className="md-stage__inner">
            {renderActiveTab(activeTab, container)}
          </div>
        </main>
      </div>

      {/* Shell Modal Windows */}
      <SettingsWindow
        open={activePanel === 'settings'}
        onClose={() => {
          controller.closePanel();
        }}
        state={state}
        controller={controller}
        alertService={container.alertService}
        imageColorExtractor={container.imageColorExtractor}
      />

      <StatisticsWindow
        open={activePanel === 'statistics'}
        onClose={() => {
          controller.closePanel();
        }}
        controller={container.statistics}
      />

      <BackupWindow
        open={activePanel === 'backup'}
        onClose={() => {
          controller.closePanel();
        }}
        backupService={container.backupService}
        fileTransfer={container.fileTransfer}
      />
    </div>
  );
}
