import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  SOUND_PRESET_IDS,
  t,
  type AlertService,
  type AppLocale,
  type AppShellController,
  type AppShellState,
  type BackupService,
  type DockPosition,
  type FileTransferPort,
  type ImageColorExtractorPort,
  type InstallPlatform,
  type InstallPromptPort,
  type SoundPresetId,
  type ThemeMode,
  type TranslationKey,
} from '../../application';
import {
  BellIcon,
  Button,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockLogoIcon,
  ExternalLinkIcon,
  GitHubIcon,
  GlobeIcon,
  IconButton,
  ModalWindow,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SegmentedButton,
  SmartphoneIcon,
  SnowflakeIcon,
  SunIcon,
  Switch,
  TransferIcon,
  VolumeIcon,
} from '../../ui';
import { PALETTE_DESCRIPTORS } from './palettes';
import { START_PAGE_OPTIONS } from './startPages';

const LazyColorSchemeWindow = lazy(() =>
  import('./ColorSchemeWindow').then((m) => ({ default: m.ColorSchemeWindow })),
);
const LazyStartPageWindow = lazy(() =>
  import('./StartPageWindow').then((m) => ({ default: m.StartPageWindow })),
);
const LazyBackupWindow = lazy(() =>
  import('../backup/BackupWindow').then((m) => ({ default: m.BackupWindow })),
);

export interface SettingsWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly state: AppShellState;
  readonly controller: AppShellController;
  readonly alertService: AlertService;
  readonly imageColorExtractor: ImageColorExtractorPort;
  readonly backupService: BackupService;
  readonly fileTransfer: FileTransferPort;
  readonly installPrompt: InstallPromptPort;
}

export const SETTINGS_TAB_IDS = [
  'about',
  'appearance',
  'general',
  'sound',
  'hotkeys',
] as const;

export type SettingsTabId = (typeof SETTINGS_TAB_IDS)[number];

export function resolveNextSettingsTab(
  current: SettingsTabId,
  key: string,
): SettingsTabId | null {
  const index = SETTINGS_TAB_IDS.indexOf(current);
  if (index === -1) {
    return null;
  }

  if (key === 'ArrowRight' || key === 'ArrowDown') {
    const next = SETTINGS_TAB_IDS[(index + 1) % SETTINGS_TAB_IDS.length];
    return next ?? null;
  }

  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    const prev =
      SETTINGS_TAB_IDS[
        (index - 1 + SETTINGS_TAB_IDS.length) % SETTINGS_TAB_IDS.length
      ];
    return prev ?? null;
  }

  return null;
}

const SETTINGS_TABS: readonly {
  readonly id: SettingsTabId;
  readonly labelKey: TranslationKey;
}[] = [
  { id: 'about', labelKey: 'settings.tab.about' },
  { id: 'appearance', labelKey: 'settings.tab.appearance' },
  { id: 'general', labelKey: 'settings.tab.general' },
  { id: 'sound', labelKey: 'settings.tab.sound' },
  { id: 'hotkeys', labelKey: 'settings.tab.hotkeys' },
];

const SOUND_LABEL_KEYS: Readonly<Record<SoundPresetId, TranslationKey>> = {
  chime: 'settings.sound.chime',
  bell: 'settings.sound.bell',
  pulse: 'settings.sound.pulse',
  marimba: 'settings.sound.marimba',
  gentle: 'settings.sound.gentle',
};

const PREVIEW_PALETTE_DOTS = PALETTE_DESCRIPTORS.slice(0, 4);

function formatPermissionStatus(
  locale: AppLocale,
  permission: 'default' | 'granted' | 'denied' | 'unsupported',
): string {
  switch (permission) {
    case 'granted':
      return t(locale, 'settings.permission.granted');
    case 'denied':
      return t(locale, 'settings.permission.denied');
    case 'unsupported':
      return t(locale, 'settings.permission.unsupported');
    case 'default':
      return t(locale, 'settings.permission.default');
  }
}

function getManualInstallInstruction(
  locale: AppLocale,
  platform: InstallPlatform,
): string {
  switch (platform) {
    case 'ios':
      return t(locale, 'settings.installHintIos');
    case 'android':
      return t(locale, 'settings.installHintAndroid');
    case 'other':
      return t(locale, 'settings.installHintOther');
  }
}

export function SettingsWindow({
  open,
  onClose,
  state,
  controller,
  alertService,
  imageColorExtractor,
  backupService,
  fileTransfer,
  installPrompt,
}: SettingsWindowProps) {
  const alertState = useSyncExternalStore(
    alertService.subscribe,
    alertService.getSnapshot,
  );
  const installState = useSyncExternalStore(
    installPrompt.subscribe,
    installPrompt.getSnapshot,
  );
  const [activeTab, setActiveTab] = useState<SettingsTabId>('about');
  const [colorWindowOpen, setColorWindowOpen] = useState(false);
  const [startPageWindowOpen, setStartPageWindowOpen] = useState(false);
  const [backupWindowOpen, setBackupWindowOpen] = useState(false);
  const [showInstallHint, setShowInstallHint] = useState(false);

  useEffect(() => {
    if (!open) {
      setColorWindowOpen(false);
      setStartPageWindowOpen(false);
      setBackupWindowOpen(false);
      setShowInstallHint(false);
      setActiveTab('about');
    }
  }, [open]);

  const { settings } = state;
  const { locale } = settings;

  const themeOptions = useMemo(
    (): readonly {
      readonly value: ThemeMode;
      readonly label: string;
      readonly icon?: ReactNode;
    }[] => [
      {
        value: 'system',
        label: t(locale, 'settings.theme.system'),
        icon: <MonitorIcon size={15} />,
      },
      {
        value: 'light',
        label: t(locale, 'settings.theme.light'),
        icon: <SunIcon size={15} />,
      },
      {
        value: 'dark',
        label: t(locale, 'settings.theme.dark'),
        icon: <MoonIcon size={15} />,
      },
      {
        value: 'amoled',
        label: t(locale, 'settings.theme.amoled'),
      },
    ],
    [locale],
  );

  const localeOptions = useMemo(
    (): readonly {
      readonly value: AppLocale;
      readonly label: string;
    }[] => [
      { value: 'en', label: t(locale, 'settings.locale.en') },
      { value: 'ru', label: t(locale, 'settings.locale.ru') },
    ],
    [locale],
  );

  const dockOptions = useMemo(
    (): readonly {
      readonly value: DockPosition;
      readonly label: string;
    }[] => [
      { value: 'bottom', label: t(locale, 'settings.dock.bottom') },
      { value: 'left', label: t(locale, 'settings.dock.left') },
      { value: 'right', label: t(locale, 'settings.dock.right') },
      { value: 'top', label: t(locale, 'settings.dock.top') },
    ],
    [locale],
  );

  const activePalette = PALETTE_DESCRIPTORS.find(
    (p) => p.id === settings.paletteId,
  );
  const activeStartPage = START_PAGE_OPTIONS.find(
    (opt) => opt.id === settings.startPage,
  );

  const handleClose = (): void => {
    alertService.stopSound();
    setColorWindowOpen(false);
    setStartPageWindowOpen(false);
    setBackupWindowOpen(false);
    setShowInstallHint(false);
    setActiveTab('about');
    onClose();
  };

  const handleInstallClick = async (): Promise<void> => {
    if (installState.isStandalone) {
      return;
    }
    if (installState.canPromptNatively) {
      const outcome = await installPrompt.promptInstall();
      if (outcome === 'manual') {
        setShowInstallHint(true);
      } else {
        setShowInstallHint(false);
      }
      return;
    }
    setShowInstallHint((prev) => !prev);
  };

  const anySubWindowOpen =
    colorWindowOpen || startPageWindowOpen || backupWindowOpen;
  const modalTitle = t(locale, 'settings.title');

  useEffect(() => {
    if (!open || anySubWindowOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable ||
          target.closest('input, textarea, select, [contenteditable="true"]') !==
            null
        ) {
          return;
        }
      } else if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]') !==
          null
      ) {
        return;
      }

      const nextTab = resolveNextSettingsTab(activeTab, event.key);
      if (nextTab === null) {
        return;
      }

      event.preventDefault();
      setActiveTab(nextTab);
      document
        .getElementById(`settings-tab-${nextTab}`)
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, anySubWindowOpen, activeTab]);

  const categoryTabs = (
    <div
      role="tablist"
      aria-label={t(locale, 'settings.tabsAria')}
      className="md-settings-tabs"
    >
      {SETTINGS_TABS.map((tab) => {
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`settings-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`settings-panel-${tab.id}`}
            onClick={() => {
              setActiveTab(tab.id);
            }}
            className="md-settings-tab"
          >
            {t(locale, tab.labelKey)}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <ModalWindow
        open={open && !anySubWindowOpen}
        onClose={handleClose}
        title={modalTitle}
        subHeader={categoryTabs}
        closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
        size="md"
        footer={
          <>
            <Button
              variant="surface"
              size="md"
              onClick={() => {
                controller.resetSettings();
              }}
              className="mr-auto"
            >
              {t(locale, 'settings.resetDefaults')}
            </Button>
            <Button variant="filled" size="md" onClick={handleClose}>
              {t(locale, 'common.done')}
            </Button>
          </>
        }
      >
        <div
          id={`settings-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${activeTab}`}
          className="flex flex-col gap-5 pt-1"
        >
          {/* TAB 1: About */}
          {activeTab === 'about' && (
            <div className="md-settings-group">
              <div className="md-setting-row md-setting-row--stack gap-3 py-5">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: 'var(--md-sys-color-primary-container)',
                      color: 'var(--md-sys-color-on-primary-container)',
                    }}
                  >
                    <ClockLogoIcon size={22} filled />
                  </span>
                  <span className="md-title-large">
                    {t(locale, 'common.appName')}
                  </span>
                </div>
                <p
                  className="md-body-medium m-0 whitespace-pre-line leading-relaxed"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  {t(locale, 'settings.aboutDescription')}
                </p>
              </div>

              <a
                href="https://github.com/JustDeax/DeaxClock"
                target="_blank"
                rel="noopener noreferrer"
                className="md-setting-row md-setting-row--interactive no-underline"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: 'var(--md-sys-color-surface-container)',
                      color: 'var(--md-sys-color-on-surface)',
                    }}
                  >
                    <GitHubIcon size={20} />
                  </span>
                  <div className="md-setting-info">
                    <span className="md-setting-name">
                      {t(locale, 'settings.sourceCode')}
                    </span>
                    <span className="md-setting-desc truncate">
                      {t(locale, 'settings.sourceCodeDesc')}
                    </span>
                  </div>
                </div>
                <span
                  className="inline-flex shrink-0"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  <ExternalLinkIcon size={16} />
                </span>
              </a>

              <div className="md-setting-row text-sm">
                <span
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  {t(locale, 'settings.author')}
                </span>
                <a
                  href="https://github.com/JustDeax"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4"
                  style={{ color: 'var(--md-sys-color-primary)' }}
                >
                  <span>JustDeax</span>
                  <ExternalLinkIcon size={13} />
                </a>
              </div>
            </div>
          )}

          {/* TAB 2: Appearance */}
          {activeTab === 'appearance' && (
            <>
              <div className="md-settings-group">
                {/* Theme Mode (System | Light | Dark | AMOLED) */}
                <div className="md-setting-row md-setting-row--stack">
                  <span className="md-setting-name">
                    {t(locale, 'settings.theme')}
                  </span>
                  <SegmentedButton
                    ariaLabel={t(locale, 'settings.themeModeAria')}
                    options={themeOptions}
                    value={settings.themeMode}
                    onChange={(mode) => {
                      controller.setThemeMode(mode);
                    }}
                    fullWidth
                  />
                </div>

                {/* Single Clean Color Scheme Entry Row */}
                <button
                  type="button"
                  onClick={() => {
                    setColorWindowOpen(true);
                  }}
                  className="md-setting-row md-setting-row--interactive"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor:
                          settings.customAccentHex ??
                          activePalette?.primary ??
                          'var(--md-sys-color-primary-container)',
                        color: '#FFFFFF',
                      }}
                    >
                      <PaletteIcon size={20} />
                    </span>
                    <div className="md-setting-info">
                      <span className="md-setting-name">
                        {t(locale, 'settings.colorScheme')}
                      </span>
                      <span className="md-setting-desc truncate">
                        {settings.customAccentHex !== null
                          ? t(locale, 'settings.colorSchemeCustomShort', {
                              hex: settings.customAccentHex,
                            })
                          : t(locale, 'settings.colorSchemeActive', {
                              palette:
                                activePalette !== undefined
                                  ? t(locale, activePalette.labelKey)
                                  : settings.paletteId,
                            })}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="md-palette-preview-dots hidden sm:inline-flex"
                    >
                      {PREVIEW_PALETTE_DOTS.map((palette) => (
                        <span
                          key={palette.id}
                          className="md-palette-preview-dot"
                          style={{ backgroundColor: palette.primary }}
                        />
                      ))}
                    </span>
                    <span
                      className="inline-flex shrink-0"
                      style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                    >
                      <ChevronRightIcon size={20} />
                    </span>
                  </div>
                </button>

                {/* Expressive Motion */}
                <div className="md-setting-row">
                  <Switch
                    checked={settings.animationsEnabled}
                    onCheckedChange={(enabled) => {
                      controller.setAnimationsEnabled(enabled);
                    }}
                    label={t(locale, 'settings.expressiveMotion')}
                    description={t(locale, 'settings.expressiveMotionDesc')}
                  />
                </div>
              </div>

              {/* Sub-section: Special Events */}
              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.section.specialEventsAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.section.specialEvents')}
                </h3>

                <div className="md-settings-group">
                  <div className="md-setting-row">
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: settings.snowfallEnabled
                            ? 'var(--md-sys-color-primary-container)'
                            : 'var(--md-sys-color-surface-container)',
                          color: settings.snowfallEnabled
                            ? 'var(--md-sys-color-on-primary-container)'
                            : 'var(--md-sys-color-on-surface-variant)',
                        }}
                      >
                        <SnowflakeIcon size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Switch
                          checked={settings.snowfallEnabled}
                          onCheckedChange={(enabled) => {
                            controller.setSnowfallEnabled(enabled);
                          }}
                          label={t(locale, 'settings.snowfall')}
                          description={t(locale, 'settings.snowfallDesc')}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* TAB 3: General */}
          {activeTab === 'general' && (
            <>
              <div className="md-settings-group">
                {/* Language Selector */}
                <div className="md-setting-row md-setting-row--stack">
                  <span className="md-setting-name">
                    {t(locale, 'settings.language')}
                  </span>
                  <SegmentedButton
                    ariaLabel={t(locale, 'settings.languageAria')}
                    options={localeOptions}
                    value={settings.locale}
                    onChange={(nextLocale) => {
                      controller.setLocale(nextLocale);
                    }}
                    fullWidth
                  />
                </div>

                {/* Navigation Bar Position */}
                <div className="md-setting-row md-setting-row--stack">
                  <span className="md-setting-name">
                    {t(locale, 'settings.navigationBar')}
                  </span>
                  <SegmentedButton
                    ariaLabel={t(locale, 'settings.navigationBarAria')}
                    options={dockOptions}
                    value={settings.navPosition}
                    onChange={(position) => {
                      controller.setNavPosition(position);
                    }}
                    fullWidth
                  />
                </div>

                {/* Start Page */}
                <button
                  type="button"
                  onClick={() => {
                    setStartPageWindowOpen(true);
                  }}
                  className="md-setting-row md-setting-row--interactive"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor:
                          'var(--md-sys-color-secondary-container)',
                        color: 'var(--md-sys-color-on-secondary-container)',
                      }}
                    >
                      {activeStartPage?.icon}
                    </span>
                    <div className="md-setting-info">
                      <span className="md-setting-name">
                        {t(locale, 'settings.startPage')}
                      </span>
                      <span className="md-setting-desc truncate">
                        {activeStartPage !== undefined
                          ? t(locale, activeStartPage.labelKey)
                          : settings.startPage}
                      </span>
                    </div>
                  </div>
                  <span
                    className="inline-flex shrink-0"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    <ChevronRightIcon size={20} />
                  </span>
                </button>

                {/* Mobile-Only PWA Install Row */}
                {installState.isMobile &&
                  (installState.isStandalone ? (
                    <div className="md-setting-row opacity-75">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor:
                              'var(--md-sys-color-primary-container)',
                            color: 'var(--md-sys-color-on-primary-container)',
                          }}
                        >
                          <SmartphoneIcon size={20} />
                        </span>
                        <div className="md-setting-info">
                          <span className="md-setting-name">
                            {t(locale, 'settings.addToHomeScreen')}
                          </span>
                          <span className="md-setting-desc">
                            {t(locale, 'settings.addedToHomeScreen')}
                          </span>
                        </div>
                      </div>
                      <span
                        className="inline-flex shrink-0"
                        style={{ color: 'var(--md-sys-color-primary)' }}
                      >
                        <CheckIcon size={18} />
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void handleInstallClick();
                      }}
                      className="md-setting-row md-setting-row--interactive"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor:
                              'var(--md-sys-color-primary-container)',
                            color: 'var(--md-sys-color-on-primary-container)',
                          }}
                        >
                          <SmartphoneIcon size={20} />
                        </span>
                        <div className="md-setting-info">
                          <span className="md-setting-name">
                            {t(locale, 'settings.addToHomeScreen')}
                          </span>
                          <span className="md-setting-desc">
                            {installState.canPromptNatively
                              ? t(locale, 'settings.installStandaloneDesc')
                              : t(locale, 'settings.installManualDesc')}
                          </span>
                        </div>
                      </div>
                      <span
                        className="inline-flex shrink-0"
                        style={{
                          color: 'var(--md-sys-color-on-surface-variant)',
                        }}
                      >
                        <ChevronRightIcon size={20} />
                      </span>
                    </button>
                  ))}
              </div>

              {installState.isMobile &&
                showInstallHint &&
                !installState.isStandalone && (
                  <div role="status" className="md-status-banner">
                    <span className="md-title-small">
                      {t(locale, 'settings.installHintTitle')}
                    </span>
                    <span className="md-body-small">
                      {getManualInstallInstruction(
                        locale,
                        installState.platform,
                      )}
                    </span>
                  </div>
                )}

              {/* Sub-section: World Clock */}
              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.section.worldClockAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.section.worldClock')}
                </h3>

                <div className="md-settings-group">
                  <div className="md-setting-row">
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: settings.showWorldClockSeconds
                            ? 'var(--md-sys-color-primary-container)'
                            : 'var(--md-sys-color-surface-container)',
                          color: settings.showWorldClockSeconds
                            ? 'var(--md-sys-color-on-primary-container)'
                            : 'var(--md-sys-color-on-surface-variant)',
                        }}
                      >
                        <GlobeIcon size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Switch
                          checked={settings.showWorldClockSeconds}
                          onCheckedChange={(enabled) => {
                            controller.setShowWorldClockSeconds(enabled);
                          }}
                          label={t(locale, 'settings.worldClockSeconds')}
                          description={t(
                            locale,
                            'settings.worldClockSecondsDesc',
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Sub-section: Data & Backup */}
              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.section.dataAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.section.data')}
                </h3>

                <div className="md-settings-group">
                  {/* Export / Import */}
                  <button
                    type="button"
                    onClick={() => {
                      setBackupWindowOpen(true);
                    }}
                    className="md-setting-row md-setting-row--interactive"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor:
                            'var(--md-sys-color-tertiary-container)',
                          color: 'var(--md-sys-color-on-tertiary-container)',
                        }}
                      >
                        <TransferIcon size={20} />
                      </span>
                      <div className="md-setting-info">
                        <span className="md-setting-name">
                          {t(locale, 'settings.exportImport')}
                        </span>
                        <span className="md-setting-desc">
                          {t(locale, 'settings.exportImportDesc')}
                        </span>
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                      }}
                    >
                      <ChevronRightIcon size={20} />
                    </span>
                  </button>
                </div>
              </section>
            </>
          )}

          {/* TAB 4: Sound */}
          {activeTab === 'sound' && (
            <div className="md-settings-group">
              {/* Alarm Tone */}
              <div className="md-setting-row flex-wrap sm:flex-nowrap">
                <div className="md-setting-info">
                  <label
                    htmlFor="deax-alarm-sound-select"
                    className="md-setting-name"
                  >
                    {t(locale, 'settings.alarmTone')}
                  </label>
                  <span className="md-setting-desc">
                    {t(locale, 'settings.alarmToneDesc')}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="relative">
                    <select
                      id="deax-alarm-sound-select"
                      value={settings.alarmSoundId}
                      onChange={(event) => {
                        const selected = SOUND_PRESET_IDS.find(
                          (id) => id === event.target.value,
                        );
                        if (selected !== undefined) {
                          controller.setAlarmSoundId(selected);
                        }
                      }}
                      className="md-select-input h-10 appearance-none pl-3.5 pr-9 text-sm font-semibold cursor-pointer"
                    >
                      {SOUND_PRESET_IDS.map((preset) => (
                        <option key={preset} value={preset}>
                          {t(locale, SOUND_LABEL_KEYS[preset])}
                        </option>
                      ))}
                    </select>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                      }}
                    >
                      <ChevronDownIcon size={16} />
                    </span>
                  </div>

                  <IconButton
                    icon={<VolumeIcon size={18} />}
                    label={t(locale, 'settings.previewAlarmAria')}
                    variant="tonal"
                    size="sm"
                    onClick={() => {
                      alertService.previewSound(settings.alarmSoundId);
                    }}
                  />
                </div>
              </div>

              {/* Timer & Pomodoro Tone */}
              <div className="md-setting-row flex-wrap sm:flex-nowrap">
                <div className="md-setting-info">
                  <label
                    htmlFor="deax-timer-sound-select"
                    className="md-setting-name"
                  >
                    {t(locale, 'settings.timerTone')}
                  </label>
                  <span className="md-setting-desc">
                    {t(locale, 'settings.timerToneDesc')}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="relative">
                    <select
                      id="deax-timer-sound-select"
                      value={settings.timerSoundId}
                      onChange={(event) => {
                        const selected = SOUND_PRESET_IDS.find(
                          (id) => id === event.target.value,
                        );
                        if (selected !== undefined) {
                          controller.setTimerSoundId(selected);
                        }
                      }}
                      className="md-select-input h-10 appearance-none pl-3.5 pr-9 text-sm font-semibold cursor-pointer"
                    >
                      {SOUND_PRESET_IDS.map((preset) => (
                        <option key={preset} value={preset}>
                          {t(locale, SOUND_LABEL_KEYS[preset])}
                        </option>
                      ))}
                    </select>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                      }}
                    >
                      <ChevronDownIcon size={16} />
                    </span>
                  </div>

                  <IconButton
                    icon={<VolumeIcon size={18} />}
                    label={t(locale, 'settings.previewTimerAria')}
                    variant="tonal"
                    size="sm"
                    onClick={() => {
                      alertService.previewSound(settings.timerSoundId);
                    }}
                  />
                </div>
              </div>

              {/* Gradual Volume Ramp */}
              <div className="md-setting-row">
                <Switch
                  checked={settings.graduallyIncreaseSound}
                  onCheckedChange={(enabled) => {
                    controller.setGraduallyIncreaseSound(enabled);
                  }}
                  label={t(locale, 'settings.gradualVolume')}
                  description={t(locale, 'settings.gradualVolumeDesc')}
                />
              </div>

              {/* Browser Notifications */}
              <div className="md-setting-row">
                <div className="md-setting-info">
                  <span className="md-setting-name">
                    {t(locale, 'settings.browserNotifications')}
                  </span>
                  <span className="md-setting-desc">
                    {formatPermissionStatus(
                      locale,
                      alertState.notificationPermission,
                    )}
                  </span>
                </div>

                {alertState.notificationPermission === 'default' && (
                  <Button
                    variant="tonal"
                    size="sm"
                    leadingIcon={<BellIcon size={16} />}
                    onClick={() => {
                      void alertService.requestNotificationPermission();
                    }}
                  >
                    {t(locale, 'settings.enable')}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: Hotkeys */}
          {activeTab === 'hotkeys' && (
            <>
              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.hotkeys.section.navigationAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.hotkeys.section.navigation')}
                </h3>
                <div className="md-settings-group">
                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.switchSections')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">←</kbd>
                      <kbd className="md-kbd">→</kbd>
                      <kbd className="md-kbd">↑</kbd>
                      <kbd className="md-kbd">↓</kbd>
                    </span>
                  </div>

                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.switchSettingsTabs')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">←</kbd>
                      <kbd className="md-kbd">→</kbd>
                      <kbd className="md-kbd">↑</kbd>
                      <kbd className="md-kbd">↓</kbd>
                    </span>
                  </div>

                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.jumpToSection')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">Alt</kbd>
                      <span aria-hidden="true" className="md-kbd-sep">
                        +
                      </span>
                      <kbd className="md-kbd">1–5</kbd>
                    </span>
                  </div>

                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.toggleSettings')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">Alt</kbd>
                      <span aria-hidden="true" className="md-kbd-sep">
                        +
                      </span>
                      <kbd className="md-kbd">,</kbd>
                    </span>
                  </div>

                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.closeOverlay')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">Esc</kbd>
                    </span>
                  </div>
                </div>
              </section>

              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.hotkeys.section.playbackAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.hotkeys.section.playback')}
                </h3>
                <div className="md-settings-group">
                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.startPause')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">
                        {t(locale, 'settings.hotkeys.key.space')}
                      </kbd>
                    </span>
                  </div>

                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.reset')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">Backspace</kbd>
                    </span>
                  </div>
                </div>
              </section>

              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.hotkeys.section.stopwatchAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.hotkeys.section.stopwatch')}
                </h3>
                <div className="md-settings-group">
                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.addLap')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">Enter</kbd>
                    </span>
                  </div>
                </div>
              </section>

              <section
                className="md-settings-section"
                aria-label={t(locale, 'settings.hotkeys.section.pomodoroAria')}
              >
                <h3 className="md-settings-section-title">
                  {t(locale, 'settings.hotkeys.section.pomodoro')}
                </h3>
                <div className="md-settings-group">
                  <div className="md-setting-row">
                    <span className="md-setting-name">
                      {t(locale, 'settings.hotkeys.nextPhase')}
                    </span>
                    <span className="md-kbd-group">
                      <kbd className="md-kbd">Enter</kbd>
                    </span>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </ModalWindow>

      {/* Nested M3 Sub-Windows (lazy-loaded & mounted only when open) */}
      {open && colorWindowOpen && (
        <Suspense fallback={null}>
          <LazyColorSchemeWindow
            open
            onClose={() => {
              setColorWindowOpen(false);
            }}
            activePaletteId={settings.paletteId}
            customAccentHex={settings.customAccentHex}
            locale={locale}
            onSelectPalette={(paletteId) => {
              controller.setPaletteId(paletteId);
            }}
            onSelectCustomAccent={(hex) => {
              controller.setCustomAccentHex(hex);
            }}
            imageColorExtractor={imageColorExtractor}
          />
        </Suspense>
      )}

      {open && startPageWindowOpen && (
        <Suspense fallback={null}>
          <LazyStartPageWindow
            open
            onClose={() => {
              setStartPageWindowOpen(false);
            }}
            value={settings.startPage}
            locale={locale}
            onSelect={(tab) => {
              controller.setStartPage(tab);
            }}
          />
        </Suspense>
      )}

      {open && backupWindowOpen && (
        <Suspense fallback={null}>
          <LazyBackupWindow
            open
            onClose={() => {
              setBackupWindowOpen(false);
            }}
            backupService={backupService}
            fileTransfer={fileTransfer}
            locale={locale}
          />
        </Suspense>
      )}
    </>
  );
}
