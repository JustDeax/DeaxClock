import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type {
  DockPosition,
  ExternalStore,
  TabId,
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
  Button,
  ClockLogoIcon,
  ExternalLinkIcon,
  FloatingNavigation,
  GlobeIcon,
  HourglassIcon,
  IconButton,
  PomodoroIcon,
  SettingsIcon,
  StatsIcon,
  StopwatchIcon,
  TransferIcon,
  type NavigationItem,
} from '../ui';
import type { AppContainer } from './container';
import { useAppShell } from './hooks';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

export interface AppShellProps {
  readonly container: AppContainer;
}

interface RunningDotProps<TState> {
  readonly store: ExternalStore<TState>;
  readonly selectRunning: (state: TState) => boolean;
}

function RunningDot<TState>({ store, selectRunning }: RunningDotProps<TState>) {
  const isRunning = useSyncExternalStore(
    store.subscribe,
    () => selectRunning(store.getSnapshot()),
  );

  if (!isRunning) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full"
      style={{
        backgroundColor: 'var(--md-sys-color-primary)',
        boxShadow: '0 0 0 2px var(--md-sys-color-surface-container-high)',
      }}
    />
  );
}

const MAIN_PADDING_BY_DOCK: Readonly<Record<DockPosition, string>> = {
  bottom: 'pt-6 pb-28 md:pt-8 md:pb-28',
  top: 'pt-6 pb-28 md:pt-28 md:pb-12',
  left: 'pt-6 pb-28 md:pt-8 md:pb-12 md:pl-32',
  right: 'pt-6 pb-28 md:pt-8 md:pb-12 md:pr-32',
};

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
        icon: (
          <span className="relative inline-flex">
            <HourglassIcon size={22} />
            <RunningDot
              store={container.timer}
              selectRunning={(v) => v.state.status === 'running'}
            />
          </span>
        ),
      },
      {
        id: 'pomodoro',
        label: 'Pomodoro',
        shortLabel: 'Focus',
        icon: (
          <span className="relative inline-flex">
            <PomodoroIcon size={22} />
            <RunningDot
              store={container.pomodoro}
              selectRunning={(v) => v.state.status === 'running'}
            />
          </span>
        ),
      },
      {
        id: 'stopwatch',
        label: 'Stopwatch',
        shortLabel: 'Watch',
        icon: (
          <span className="relative inline-flex">
            <StopwatchIcon size={22} />
            <RunningDot
              store={container.stopwatch}
              selectRunning={(v) => v.state.status === 'running'}
            />
          </span>
        ),
      },
      {
        id: 'alarm',
        label: 'Alarm',
        icon: (
          <span className="relative inline-flex">
            <AlarmIcon size={22} />
            <RunningDot
              store={container.alarm}
              selectRunning={(v) =>
                v.ringingAlarm !== null ||
                v.state.items.some((item) => item.status !== 'off')
              }
            />
          </span>
        ),
      },
    ],
    [container.alarm, container.pomodoro, container.stopwatch, container.timer],
  );

  const { activeTab, activePanel, settings } = state;

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Top Shell Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Top-Left Brand Panel (Deax Clock | Author) */}
        <div className="md-brand-pill inline-flex items-center gap-2.5 px-3.5 py-2">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--md-sys-color-primary-container)',
              color: 'var(--md-sys-color-on-primary-container)',
            }}
          >
            <ClockLogoIcon size={17} />
          </span>

          <div className="flex items-center gap-2">
            <span className="md-title-small font-semibold tracking-tight">
              Deax Clock
            </span>
            <span
              aria-hidden="true"
              style={{ color: 'var(--md-sys-color-outline)' }}
            >
              |
            </span>
            <a
              href="https://github.com/JustDeax"
              target="_blank"
              rel="noopener noreferrer"
              className="md-label-medium inline-flex items-center gap-1 underline-offset-4 hover:underline"
              style={{ color: 'var(--md-sys-color-primary)' }}
            >
              <span>JustDeax</span>
              <ExternalLinkIcon size={12} />
            </a>
          </div>
        </div>

        {/* Top-Right Shell Action Buttons: Statistics, Export / Import, Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:flex items-center gap-2">
            <Button
              variant={activePanel === 'statistics' ? 'filled' : 'tonal'}
              size="sm"
              leadingIcon={<StatsIcon size={18} />}
              onClick={() => {
                controller.togglePanel('statistics');
              }}
            >
              Statistics
            </Button>

            <Button
              variant={activePanel === 'backup' ? 'filled' : 'tonal'}
              size="sm"
              leadingIcon={<TransferIcon size={18} />}
              onClick={() => {
                controller.togglePanel('backup');
              }}
            >
              Export / Import
            </Button>

            <Button
              variant={activePanel === 'settings' ? 'filled' : 'tonal'}
              size="sm"
              leadingIcon={<SettingsIcon size={18} />}
              onClick={() => {
                controller.togglePanel('settings');
              }}
            >
              Settings
            </Button>
          </div>

          <div className="flex md:hidden items-center gap-1.5">
            <IconButton
              icon={<StatsIcon size={20} />}
              label="Statistics"
              variant="tonal"
              size="md"
              selected={activePanel === 'statistics'}
              onClick={() => {
                controller.togglePanel('statistics');
              }}
            />
            <IconButton
              icon={<TransferIcon size={20} />}
              label="Export / Import"
              variant="tonal"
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
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 ${MAIN_PADDING_BY_DOCK[settings.navPosition]}`}
      >
        {renderActiveTab(activeTab, container)}
      </main>

      {/* Adaptive Floating Material Design 3 Navigation Panel */}
      <FloatingNavigation
        items={navItems}
        activeId={activeTab}
        onSelect={(tab) => {
          controller.setActiveTab(tab);
        }}
        position={settings.navPosition}
        ariaLabel="Clock sections"
      />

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
