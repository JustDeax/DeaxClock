import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  durationPartsToMs,
  formatDurationHms,
  t,
  type AppLocale,
  type ExternalStore,
  type TabId,
} from '../application';
import {
  AlarmPage,
  PomodoroPage,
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
  SnowfallOverlay,
  StatsIcon,
  StopwatchIcon,
  SunIcon,
  type NavigationItem,
} from '../ui';
import type { AppContainer } from './container';
import { useAppShell } from './hooks';
import { NewYearFireworksGate } from './NewYearFireworksGate';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

const LazySettingsWindow = lazy(() =>
  import('../features/settings/SettingsWindow').then((m) => ({
    default: m.SettingsWindow,
  })),
);
const LazyStatisticsWindow = lazy(() =>
  import('../features/statistics/StatisticsWindow').then((m) => ({
    default: m.StatisticsWindow,
  })),
);

export interface AppShellProps {
  readonly container: AppContainer;
}

function getTabTitle(locale: AppLocale, tab: TabId): string {
  switch (tab) {
    case 'world-clock':
      return t(locale, 'nav.worldClock');
    case 'timer':
      return t(locale, 'nav.timer');
    case 'pomodoro':
      return t(locale, 'nav.pomodoro');
    case 'stopwatch':
      return t(locale, 'nav.stopwatch');
    case 'alarm':
      return t(locale, 'nav.alarm');
  }
}

const DEFAULT_CHIP_MIN_WIDTH = 168;
const CHIP_HYSTERESIS_PX = 16;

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
  readonly locale: AppLocale;
  readonly activeTab: TabId;
  readonly onSelectTab: (tab: TabId) => void;
  readonly visible: boolean;
  readonly chipRef: RefObject<HTMLButtonElement | null>;
}

function compactHms(hours: number, minutes: number, seconds: number): string {
  const full = formatDurationHms(durationPartsToMs({ hours, minutes, seconds }));
  return hours === 0 ? full.slice(3) : full;
}

function GlobalStatusChip({
  container,
  locale,
  activeTab,
  onSelectTab,
  visible,
  chipRef,
}: GlobalStatusChipProps) {
  const timerLabel = useSyncExternalStore(container.timer.subscribe, () => {
    const view = container.timer.getSnapshot();
    if (view.state.status !== 'running') {
      return null;
    }
    const { hours, minutes, seconds } = view.snapshot.displayParts;
    return t(locale, 'shell.statusChip.timer', {
      time: compactHms(hours, minutes, seconds),
    });
  });

  const pomodoroLabel = useSyncExternalStore(container.pomodoro.subscribe, () => {
    const view = container.pomodoro.getSnapshot();
    if (view.state.status !== 'running') {
      return null;
    }
    const { hours, minutes, seconds } = view.snapshot.displayParts;
    const key =
      view.state.phase === 'work'
        ? 'shell.statusChip.focus'
        : 'shell.statusChip.break';
    return t(locale, key, { time: compactHms(hours, minutes, seconds) });
  });

  const stopwatchLabel = useSyncExternalStore(
    container.stopwatch.subscribe,
    () => {
      const view = container.stopwatch.getSnapshot();
      if (view.state.status !== 'running') {
        return null;
      }
      const { hours, minutes, seconds } = view.snapshot.formatted;
      return t(locale, 'shell.statusChip.stopwatch', {
        time: compactHms(hours, minutes, seconds),
      });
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

  if (!visible || targetTab === null || label === null) {
    return null;
  }

  return (
    <button
      ref={chipRef}
      type="button"
      onClick={() => {
        onSelectTab(targetTab);
      }}
      title={t(locale, 'shell.statusChip.jumpTo', {
        tab: getTabTitle(locale, targetTab),
      })}
      className="md-status-chip self-center shrink-0"
    >
      <span aria-hidden="true" className="md-status-chip__dot" />
      <span className="md-tabular-nums">{label}</span>
    </button>
  );
}

function renderActiveTab(
  tab: TabId,
  container: AppContainer,
  locale: AppLocale,
  showWorldClockSeconds: boolean,
): ReactNode {
  switch (tab) {
    case 'world-clock':
      return (
        <WorldClockPage
          controller={container.worldClock}
          citySearch={container.citySearch}
          locale={locale}
          showSeconds={showWorldClockSeconds}
        />
      );
    case 'timer':
      return <TimerPage controller={container.timer} locale={locale} />;
    case 'pomodoro':
      return <PomodoroPage controller={container.pomodoro} locale={locale} />;
    case 'stopwatch':
      return <StopwatchPage controller={container.stopwatch} locale={locale} />;
    case 'alarm':
      return (
        <AlarmPage
          controller={container.alarm}
          alertService={container.alertService}
          locale={locale}
        />
      );
  }
}

export function AppShell({ container }: AppShellProps) {
  const controller = container.appShell;
  const state = useAppShell(controller);
  useKeyboardShortcuts(container);

  const headerRef = useRef<HTMLElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const chipRef = useRef<HTMLButtonElement | null>(null);
  const lastChipWidthRef = useRef<number>(DEFAULT_CHIP_MIN_WIDTH);
  const [chipFits, setChipFits] = useState(true);

  const { activeTab, activePanel, settings, resolvedTheme } = state;
  const { locale } = settings;
  const isDarkSurface = resolvedTheme === 'dark' || resolvedTheme === 'amoled';
  const localTimeZone = useMemo(
    () => container.timeProvider.getLocalTimeZone(),
    [container],
  );

  useEffect(() => {
    const measureChipFit = (): void => {
      const header = headerRef.current;
      const brand = brandRef.current;
      const actions = actionsRef.current;
      if (header === null || brand === null || actions === null) {
        return;
      }

      const chipEl = chipRef.current;
      if (chipEl !== null && chipEl.offsetWidth > 0) {
        lastChipWidthRef.current = Math.max(
          chipEl.offsetWidth,
          DEFAULT_CHIP_MIN_WIDTH - 24,
        );
      }

      const style = window.getComputedStyle(header);
      const padLeft = Number.parseFloat(style.paddingLeft) || 0;
      const padRight = Number.parseFloat(style.paddingRight) || 0;
      const innerWidth = header.clientWidth - padLeft - padRight;
      const usedWidth = brand.offsetWidth + actions.offsetWidth + 32;
      const available = innerWidth - usedWidth;
      const requiredWidth = lastChipWidthRef.current;

      setChipFits((prev) => {
        if (prev) {
          return available >= requiredWidth;
        }
        return available >= requiredWidth + CHIP_HYSTERESIS_PX;
      });
    };

    measureChipFit();

    if (typeof ResizeObserver === 'function' && headerRef.current !== null) {
      const observer = new ResizeObserver(measureChipFit);
      observer.observe(headerRef.current);
      if (brandRef.current !== null) {
        observer.observe(brandRef.current);
      }
      return () => {
        observer.disconnect();
      };
    }

    window.addEventListener('resize', measureChipFit);
    return () => {
      window.removeEventListener('resize', measureChipFit);
    };
  }, [activeTab, locale]);

  const navItems: readonly NavigationItem<TabId>[] = useMemo(
    () => [
      {
        id: 'world-clock',
        label: t(locale, 'nav.worldClock'),
        shortLabel: t(locale, 'nav.worldClockShort'),
        icon: <GlobeIcon size={23} />,
        activeIcon: <GlobeIcon size={23} filled />,
      },
      {
        id: 'timer',
        label: t(locale, 'nav.timer'),
        shortLabel: t(locale, 'nav.timerShort'),
        icon: <HourglassIcon size={23} />,
        activeIcon: <HourglassIcon size={23} filled />,
        badge: (
          <NavRunningBadge
            store={container.timer}
            selectVisible={(v) => v.state.status === 'running'}
          />
        ),
      },
      {
        id: 'pomodoro',
        label: t(locale, 'nav.pomodoro'),
        shortLabel: t(locale, 'nav.pomodoroShort'),
        icon: <PomodoroIcon size={23} />,
        activeIcon: <PomodoroIcon size={23} filled />,
        badge: (
          <NavRunningBadge
            store={container.pomodoro}
            selectVisible={(v) => v.state.status === 'running'}
          />
        ),
      },
      {
        id: 'stopwatch',
        label: t(locale, 'nav.stopwatch'),
        shortLabel: t(locale, 'nav.stopwatchShort'),
        icon: <StopwatchIcon size={23} />,
        activeIcon: <StopwatchIcon size={23} filled />,
        badge: (
          <NavRunningBadge
            store={container.stopwatch}
            selectVisible={(v) => v.state.status === 'running'}
          />
        ),
      },
      {
        id: 'alarm',
        label: t(locale, 'nav.alarm'),
        shortLabel: t(locale, 'nav.alarmShort'),
        icon: <AlarmIcon size={23} />,
        activeIcon: <AlarmIcon size={23} filled />,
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
    [
      locale,
      container.alarm,
      container.pomodoro,
      container.stopwatch,
      container.timer,
    ],
  );

  return (
    <div className="md-app-shell" data-dock={settings.navPosition}>
      {/* Seamless M3 Expressive Navigation Bar */}
      <FloatingNavigation
        items={navItems}
        activeId={activeTab}
        onSelect={(tab) => {
          controller.setActiveTab(tab);
        }}
        position={settings.navPosition}
        ariaLabel={t(locale, 'nav.sectionsAria')}
      />

      {/* Main Workspace (Top Bar + Independent Scrollable Stage) */}
      <div className="md-workspace">
        <header ref={headerRef} className="md-top-bar">
          <div className="md-view-title">
            <div
              ref={brandRef}
              className="flex min-w-0 items-center gap-1.5"
            >
              <span className="truncate">{getTabTitle(locale, activeTab)}</span>
              <span aria-hidden="true" className="shrink-0">
                •
              </span>
              <a
                href="https://github.com/JustDeax"
                target="_blank"
                rel="noopener noreferrer"
                className="md-author-link"
              >
                JustDeax
              </a>
            </div>
            <GlobalStatusChip
              container={container}
              locale={locale}
              activeTab={activeTab}
              onSelectTab={(tab) => {
                controller.setActiveTab(tab);
              }}
              visible={chipFits}
              chipRef={chipRef}
            />
          </div>

          {/* Clean 44x44 Circular Icon Controls (Theme, Statistics, Settings) */}
          <div ref={actionsRef} className="flex items-center gap-1 sm:gap-2 shrink-0">
            <IconButton
              icon={
                isDarkSurface ? (
                  <SunIcon size={21} />
                ) : (
                  <MoonIcon size={21} />
                )
              }
              label={
                isDarkSurface
                  ? t(locale, 'shell.switchToLight')
                  : t(locale, 'shell.switchToDark')
              }
              variant="standard"
              size="md"
              onClick={() => {
                controller.setThemeMode(isDarkSurface ? 'light' : 'dark');
              }}
            />

            <IconButton
              icon={<StatsIcon size={21} filled={activePanel === 'statistics'} />}
              label={t(locale, 'shell.statistics')}
              variant="standard"
              size="md"
              selected={activePanel === 'statistics'}
              onClick={() => {
                controller.togglePanel('statistics');
              }}
            />

            <IconButton
              icon={
                <SettingsIcon size={21} filled={activePanel === 'settings'} />
              }
              label={t(locale, 'shell.settings')}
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
            {renderActiveTab(
              activeTab,
              container,
              locale,
              settings.showWorldClockSeconds,
            )}
          </div>
        </main>
      </div>

      {/* Automatic New Year Midnight Fireworks Gate (lazy-loads engine only during window or preview) */}
      <NewYearFireworksGate
        getNowMs={() => container.timeProvider.now()}
        timeZone={localTimeZone}
        tone={resolvedTheme}
      />

      {/* Ambient Seasonal Snowfall Overlay (above stage, beneath modals & alerts) */}
      <SnowfallOverlay
        enabled={settings.snowfallEnabled}
        tone={resolvedTheme}
      />

      {/* Shell Modal Windows (lazy-loaded & mounted only when open) */}
      {activePanel === 'settings' && (
        <Suspense fallback={null}>
          <LazySettingsWindow
            open
            onClose={() => {
              controller.closePanel();
            }}
            state={state}
            controller={controller}
            alertService={container.alertService}
            imageColorExtractor={container.imageColorExtractor}
            backupService={container.backupService}
            fileTransfer={container.fileTransfer}
            installPrompt={container.installPrompt}
          />
        </Suspense>
      )}

      {activePanel === 'statistics' && (
        <Suspense fallback={null}>
          <LazyStatisticsWindow
            open
            onClose={() => {
              controller.closePanel();
            }}
            controller={container.statistics}
            locale={locale}
          />
        </Suspense>
      )}
    </div>
  );
}
