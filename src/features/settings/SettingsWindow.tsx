import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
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
  ExternalLinkIcon,
  IconButton,
  ModalWindow,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SegmentedButton,
  SmartphoneIcon,
  SunIcon,
  Switch,
  TransferIcon,
  VolumeIcon,
} from '../../ui';
import { BackupWindow } from '../backup/BackupWindow';
import {
  ColorSchemeWindow,
  PALETTE_DESCRIPTORS,
} from './ColorSchemeWindow';
import {
  START_PAGE_OPTIONS,
  StartPageWindow,
} from './StartPageWindow';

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

const SOUND_LABEL_KEYS: Readonly<Record<SoundPresetId, TranslationKey>> = {
  chime: 'settings.sound.chime',
  bell: 'settings.sound.bell',
  pulse: 'settings.sound.pulse',
  marimba: 'settings.sound.marimba',
  gentle: 'settings.sound.gentle',
};

const QUICK_PALETTES = PALETTE_DESCRIPTORS.slice(0, 6);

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
  const [colorWindowOpen, setColorWindowOpen] = useState(false);
  const [startPageWindowOpen, setStartPageWindowOpen] = useState(false);
  const [backupWindowOpen, setBackupWindowOpen] = useState(false);
  const [showInstallHint, setShowInstallHint] = useState(false);

  const { settings } = state;
  const { locale } = settings;

  const themeOptions = useMemo(
    (): readonly {
      readonly value: ThemeMode;
      readonly label: string;
      readonly icon: ReactNode;
    }[] => [
      {
        value: 'system',
        label: t(locale, 'settings.theme.system'),
        icon: <MonitorIcon size={16} />,
      },
      {
        value: 'light',
        label: t(locale, 'settings.theme.light'),
        icon: <SunIcon size={16} />,
      },
      {
        value: 'dark',
        label: t(locale, 'settings.theme.dark'),
        icon: <MoonIcon size={16} />,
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

  return (
    <>
      <ModalWindow
        open={open && !anySubWindowOpen}
        onClose={handleClose}
        title={modalTitle}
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
        <div className="flex flex-col gap-6">
          {/* Section 1 (Top): Compact Text About */}
          <section
            className="md-settings-section"
            aria-label={t(locale, 'settings.section.aboutAria')}
          >
            <h3 className="md-settings-section-title">
              {t(locale, 'settings.section.about')}
            </h3>

            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info gap-1.5">
                <span className="md-setting-name">
                  {t(locale, 'common.appName')}
                </span>
                <p className="md-setting-desc m-0 leading-relaxed">
                  {t(locale, 'settings.aboutDescription')}
                </p>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-sm">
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
          </section>

          {/* Section 2: Appearance */}
          <section
            className="md-settings-section"
            aria-label={t(locale, 'settings.section.appearanceAria')}
          >
            <h3 className="md-settings-section-title">
              {t(locale, 'settings.section.appearance')}
            </h3>

            {/* Theme Mode */}
            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info">
                <span className="md-setting-name">
                  {t(locale, 'settings.theme')}
                </span>
                <span className="md-setting-desc">
                  {t(locale, 'settings.themeDesc')}
                </span>
              </div>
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

            {/* Quick Palette Swatches (6 primary presets) */}
            <div
              role="radiogroup"
              aria-label={t(locale, 'settings.quickPalettesAria')}
              className="md-theme-swatches"
            >
              {QUICK_PALETTES.map((palette) => {
                const selected =
                  settings.customAccentHex === null &&
                  settings.paletteId === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-active={selected ? 'true' : 'false'}
                    onClick={() => {
                      controller.setPaletteId(palette.id);
                    }}
                    className="md-swatch-btn"
                  >
                    <span
                      className="md-swatch-circle"
                      style={{ backgroundColor: palette.primary }}
                    />
                    <span>{t(locale, palette.labelKey)}</span>
                  </button>
                );
              })}
            </div>

            {/* Color Scheme Sub-Window */}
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
                  <span className="md-setting-desc">
                    {settings.customAccentHex !== null
                      ? t(locale, 'settings.colorSchemeDescCustom', {
                          hex: settings.customAccentHex,
                        })
                      : t(locale, 'settings.colorSchemeDesc')}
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
          </section>

          {/* Section 3: Interface & Layout */}
          <section
            className="md-settings-section"
            aria-label={t(locale, 'settings.section.interfaceAria')}
          >
            <h3 className="md-settings-section-title">
              {t(locale, 'settings.section.interface')}
            </h3>

            {/* Language Selector (English | Русский) */}
            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info">
                <span className="md-setting-name">
                  {t(locale, 'settings.language')}
                </span>
                <span className="md-setting-desc">
                  {t(locale, 'settings.languageDesc')}
                </span>
              </div>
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

            {/* Navigation Bar Dock Position */}
            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info">
                <span className="md-setting-name">
                  {t(locale, 'settings.navigationBar')}
                </span>
                <span className="md-setting-desc">
                  {t(locale, 'settings.navigationBarDesc')}
                </span>
              </div>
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

            {/* Start Page Sub-Window */}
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
                    backgroundColor: 'var(--md-sys-color-secondary-container)',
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

            {/* Animations Switch */}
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

            {/* Mobile-Only PWA Install Row: Add to Home Screen */}
            {installState.isMobile && (
              <div className="flex flex-col gap-2">
                {installState.isStandalone ? (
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
                      style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                    >
                      <ChevronRightIcon size={20} />
                    </span>
                  </button>
                )}

                {showInstallHint && !installState.isStandalone && (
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
              </div>
            )}
          </section>

          {/* Section 4: Sound & Alerts */}
          <section
            className="md-settings-section"
            aria-label={t(locale, 'settings.section.soundAria')}
          >
            <h3 className="md-settings-section-title">
              {t(locale, 'settings.section.sound')}
            </h3>

            {/* Alarm Sound Row */}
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
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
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

            {/* Timer & Pomodoro Sound Row */}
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
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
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
          </section>

          {/* Section 5: Data & Backup */}
          <section
            className="md-settings-section"
            aria-label={t(locale, 'settings.section.dataAria')}
          >
            <h3 className="md-settings-section-title">
              {t(locale, 'settings.section.data')}
            </h3>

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
                    backgroundColor: 'var(--md-sys-color-tertiary-container)',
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
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                <ChevronRightIcon size={20} />
              </span>
            </button>
          </section>
        </div>
      </ModalWindow>

      {/* Nested M3 Sub-Windows */}
      <ColorSchemeWindow
        open={open && colorWindowOpen}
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

      <StartPageWindow
        open={open && startPageWindowOpen}
        onClose={() => {
          setStartPageWindowOpen(false);
        }}
        value={settings.startPage}
        locale={locale}
        onSelect={(tab) => {
          controller.setStartPage(tab);
        }}
      />

      <BackupWindow
        open={open && backupWindowOpen}
        onClose={() => {
          setBackupWindowOpen(false);
        }}
        backupService={backupService}
        fileTransfer={fileTransfer}
        locale={locale}
      />
    </>
  );
}
