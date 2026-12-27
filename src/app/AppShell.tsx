import type { ReactNode } from 'react';
import type { AppShellController, DockPosition, TabId } from '../application';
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
import { useAppShell } from './useAppShell';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

export interface AppShellProps {
  readonly controller: AppShellController;
}

const NAV_ITEMS: readonly NavigationItem<TabId>[] = [
  { id: 'world-clock', label: 'World Clock', shortLabel: 'World', icon: <GlobeIcon size={22} /> },
  { id: 'timer', label: 'Timer', icon: <HourglassIcon size={22} /> },
  { id: 'pomodoro', label: 'Pomodoro', shortLabel: 'Focus', icon: <PomodoroIcon size={22} /> },
  { id: 'stopwatch', label: 'Stopwatch', shortLabel: 'Watch', icon: <StopwatchIcon size={22} /> },
  { id: 'alarm', label: 'Alarm', icon: <AlarmIcon size={22} /> },
];

const MAIN_PADDING_BY_DOCK: Readonly<Record<DockPosition, string>> = {
  bottom: 'pt-6 pb-28 md:pt-8 md:pb-28',
  top: 'pt-6 pb-28 md:pt-28 md:pb-12',
  left: 'pt-6 pb-28 md:pt-8 md:pb-12 md:pl-32',
  right: 'pt-6 pb-28 md:pt-8 md:pb-12 md:pr-32',
};

function renderActiveTab(tab: TabId): ReactNode {
  switch (tab) {
    case 'world-clock':
      return <WorldClockPage />;
    case 'timer':
      return <TimerPage />;
    case 'pomodoro':
      return <PomodoroPage />;
    case 'stopwatch':
      return <StopwatchPage />;
    case 'alarm':
      return <AlarmPage />;
  }
}

export function AppShell({ controller }: AppShellProps) {
  const state = useAppShell(controller);
  useKeyboardShortcuts(controller);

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
        {renderActiveTab(activeTab)}
      </main>

      {/* Adaptive Floating Material Design 3 Navigation Panel */}
      <FloatingNavigation
        items={NAV_ITEMS}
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
      />

      <StatisticsWindow
        open={activePanel === 'statistics'}
        onClose={() => {
          controller.closePanel();
        }}
      />

      <BackupWindow
        open={activePanel === 'backup'}
        onClose={() => {
          controller.closePanel();
        }}
      />
    </div>
  );
}
