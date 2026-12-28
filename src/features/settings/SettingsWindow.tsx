import { useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  SOUND_PRESET_IDS,
  type AlertService,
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

const THEME_OPTIONS: readonly {
  readonly value: ThemeMode;
  readonly label: string;
  readonly icon: ReactNode;
}[] = [
  { value: 'system', label: 'System', icon: <MonitorIcon size={16} /> },
  { value: 'light', label: 'Light', icon: <SunIcon size={16} /> },
  { value: 'dark', label: 'Dark', icon: <MoonIcon size={16} /> },
];

const DOCK_OPTIONS: readonly {
  readonly value: DockPosition;
  readonly label: string;
}[] = [
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'top', label: 'Top' },
];

const SOUND_LABELS: Readonly<Record<SoundPresetId, string>> = {
  chime: 'Chime',
  bell: 'Crystal Bell',
  pulse: 'Digital Pulse',
  marimba: 'Warm Marimba',
  gentle: 'Gentle Rise',
};

const QUICK_PALETTES = PALETTE_DESCRIPTORS.slice(0, 6);

function formatPermissionStatus(
  permission: 'default' | 'granted' | 'denied' | 'unsupported',
): string {
  switch (permission) {
    case 'granted':
      return 'Enabled in browser';
    case 'denied':
      return 'Blocked in browser settings';
    case 'unsupported':
      return 'Not supported in this browser';
    case 'default':
      return 'Allow alerts when tab is in background';
  }
}

function getManualInstallInstruction(platform: InstallPlatform): string {
  switch (platform) {
    case 'ios':
      return 'Tap Share → Add to Home Screen';
    case 'android':
      return 'Open browser menu (⋮) → Add to Home Screen / Install app';
    case 'other':
      return 'Open browser menu → Add to Home Screen / Install app';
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

  return (
    <>
      <ModalWindow
        open={open && !anySubWindowOpen}
        onClose={handleClose}
        title="Settings"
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
              Reset defaults
            </Button>
            <Button variant="filled" size="md" onClick={handleClose}>
              Done
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {/* Section 1 (Top): Compact Text About */}
          <section className="md-settings-section" aria-label="About Deax Clock">
            <h3 className="md-settings-section-title">About</h3>

            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info gap-1.5">
                <span className="md-setting-name">Deax Clock</span>
                <p className="md-setting-desc m-0 leading-relaxed">
                  A 100% client-side Material Design 3 clock suite built to run
                  entirely in your browser with zero backend. Includes World
                  Clock, Countdown Timer with saved presets, customizable
                  Pomodoro cycles, a precision Stopwatch with laps, and
                  persistent Alarms with synthesized Web Audio alerts. Focus
                  analytics stay privately in IndexedDB alongside JSON
                  Export/Import backup and full theme customization.
                </p>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-sm">
                <span
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  Author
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
          <section className="md-settings-section" aria-label="Appearance">
            <h3 className="md-settings-section-title">
              Appearance — Material 3 Expressive
            </h3>

            {/* Theme Mode */}
            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info">
                <span className="md-setting-name">Theme</span>
                <span className="md-setting-desc">
                  Follow system appearance or lock light / dark palette
                </span>
              </div>
              <SegmentedButton
                ariaLabel="Theme mode"
                options={THEME_OPTIONS}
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
              aria-label="Quick color palettes"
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
                    <span>{palette.label}</span>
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
                  <span className="md-setting-name">Color Scheme</span>
                  <span className="md-setting-desc">
                    {settings.customAccentHex !== null
                      ? `Custom color · ${settings.customAccentHex} · More preset colors · Color from image`
                      : 'More preset colors · Custom color · Color from image'}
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
            aria-label="Interface and layout"
          >
            <h3 className="md-settings-section-title">Interface &amp; Layout</h3>

            {/* Navigation Bar Dock Position */}
            <div className="md-setting-row md-setting-row--stack">
              <div className="md-setting-info">
                <span className="md-setting-name">Navigation Bar</span>
                <span className="md-setting-desc">
                  Dock position on desktop screens
                </span>
              </div>
              <SegmentedButton
                ariaLabel="Navigation bar position"
                options={DOCK_OPTIONS}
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
                  <span className="md-setting-name">Start Page</span>
                  <span className="md-setting-desc truncate">
                    {activeStartPage?.label ?? settings.startPage}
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
                label="Expressive motion"
                description="Spring transitions and morphing controls"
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
                          Add to Home Screen
                        </span>
                        <span className="md-setting-desc">
                          Already added to home screen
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
                          Add to Home Screen
                        </span>
                        <span className="md-setting-desc">
                          {installState.canPromptNatively
                            ? 'Install Deax Clock as a standalone app'
                            : 'Launch Deax Clock directly from your home screen'}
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
                      How to add to Home Screen
                    </span>
                    <span className="md-body-small">
                      {getManualInstallInstruction(installState.platform)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section 4: Sound & Alerts */}
          <section className="md-settings-section" aria-label="Sound and alerts">
            <h3 className="md-settings-section-title">Sound &amp; Alerts</h3>

            {/* Alarm Sound Row */}
            <div className="md-setting-row flex-wrap sm:flex-nowrap">
              <div className="md-setting-info">
                <label
                  htmlFor="deax-alarm-sound-select"
                  className="md-setting-name"
                >
                  Alarm tone
                </label>
                <span className="md-setting-desc">
                  Synthesized offline chime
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
                        {SOUND_LABELS[preset]}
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
                  label="Preview alarm tone"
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
                  Timer &amp; Pomodoro tone
                </label>
                <span className="md-setting-desc">
                  Played when countdown completes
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
                        {SOUND_LABELS[preset]}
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
                  label="Preview timer tone"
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
                label="Gradually increase volume"
                description="Start alerts softly and ramp volume smoothly"
              />
            </div>

            {/* Browser Notifications */}
            <div className="md-setting-row">
              <div className="md-setting-info">
                <span className="md-setting-name">Browser notifications</span>
                <span className="md-setting-desc">
                  {formatPermissionStatus(alertState.notificationPermission)}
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
                  Enable
                </Button>
              )}
            </div>
          </section>

          {/* Section 5: Data & Backup */}
          <section className="md-settings-section" aria-label="Data and backup">
            <h3 className="md-settings-section-title">Data &amp; Backup</h3>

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
                  <span className="md-setting-name">Export / Import</span>
                  <span className="md-setting-desc">
                    Backup or restore settings, timers, alarms, and statistics as
                    JSON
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
      />
    </>
  );
}
