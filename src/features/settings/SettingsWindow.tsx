import { useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  SOUND_PRESET_IDS,
  type AlertService,
  type AppShellController,
  type AppShellState,
  type DockPosition,
  type ImageColorExtractorPort,
  type SoundPresetId,
  type ThemeMode,
} from '../../application';
import {
  BellIcon,
  Button,
  Card,
  ChevronRightIcon,
  Chip,
  ExternalLinkIcon,
  ModalWindow,
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SegmentedButton,
  SunIcon,
  Switch,
  VolumeIcon,
} from '../../ui';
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
  chime: 'Chime (Warm Chord)',
  bell: 'Bell (Crisp Ring)',
  pulse: 'Pulse (Rhythmic)',
  marimba: 'Marimba (Melodic)',
  gentle: 'Gentle (Soft Rise)',
};

export function SettingsWindow({
  open,
  onClose,
  state,
  controller,
  alertService,
  imageColorExtractor,
}: SettingsWindowProps) {
  const alertState = useSyncExternalStore(
    alertService.subscribe,
    alertService.getSnapshot,
  );
  const [colorWindowOpen, setColorWindowOpen] = useState(false);
  const [startPageWindowOpen, setStartPageWindowOpen] = useState(false);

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
    onClose();
  };

  return (
    <>
      <ModalWindow
        open={open && !colorWindowOpen && !startPageWindowOpen}
        onClose={handleClose}
        title="Settings"
        subtitle="Appearance, sound alerts, and local preferences"
        size="md"
        footer={
          <>
            <Button
              variant="text"
              size="md"
              onClick={() => {
                controller.resetSettings();
              }}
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
          {/* Theme Mode */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="md-title-medium m-0">Theme Mode</h3>
              <Chip variant="primary">{state.resolvedTheme}</Chip>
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

          {/* Color Scheme & Start Page Sub-Windows */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setColorWindowOpen(true);
              }}
              className="md-state-layer flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--md-sys-color-surface-container)',
                color: 'var(--md-sys-color-on-surface)',
                border: '1px solid var(--md-sys-color-outline-variant)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor:
                      settings.customAccentHex ??
                      'var(--md-sys-color-primary-container)',
                    color:
                      settings.customAccentHex !== null
                        ? 'var(--md-sys-color-on-primary)'
                        : 'var(--md-sys-color-on-primary-container)',
                  }}
                >
                  <PaletteIcon size={20} />
                </span>
                <div className="min-w-0">
                  <div className="md-title-medium">Color Scheme</div>
                  <div
                    className="md-body-small truncate"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    {settings.customAccentHex !== null
                      ? `Custom accent · ${settings.customAccentHex}`
                      : `Palette · ${activePalette?.label ?? settings.paletteId}`}
                  </div>
                </div>
              </div>
              <ChevronRightIcon size={20} />
            </button>

            <button
              type="button"
              onClick={() => {
                setStartPageWindowOpen(true);
              }}
              className="md-state-layer flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--md-sys-color-surface-container)',
                color: 'var(--md-sys-color-on-surface)',
                border: '1px solid var(--md-sys-color-outline-variant)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: 'var(--md-sys-color-secondary-container)',
                    color: 'var(--md-sys-color-on-secondary-container)',
                  }}
                >
                  {activeStartPage?.icon}
                </span>
                <div className="min-w-0">
                  <div className="md-title-medium">Start Page</div>
                  <div
                    className="md-body-small truncate"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    {activeStartPage?.label ?? settings.startPage}
                  </div>
                </div>
              </div>
              <ChevronRightIcon size={20} />
            </button>
          </div>

          {/* Navigation Position */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-0.5">
              <h3 className="md-title-medium m-0">Navigation Position</h3>
              <p
                className="md-body-small m-0"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                Place the floating Material Design 3 navigation panel on any edge on desktop.
              </p>
            </div>
            <SegmentedButton
              ariaLabel="Navigation dock position"
              options={DOCK_OPTIONS}
              value={settings.navPosition}
              onChange={(position) => {
                controller.setNavPosition(position);
              }}
              fullWidth
            />
          </div>

          {/* Sound & Notification Preferences */}
          <Card variant="filled" padding="md" className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="md-title-medium m-0">Sounds &amp; Alerts</h3>
              <Chip variant="surface">Web Audio API</Chip>
            </div>

            {/* Alarm Expired Sound */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="deax-alarm-sound-select"
                className="md-title-small"
              >
                Alarm expired sound
              </label>
              <div className="flex items-center gap-2">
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
                  className="md-text-input md-body-medium flex-1 px-3.5 py-2.5 cursor-pointer"
                >
                  {SOUND_PRESET_IDS.map((preset) => (
                    <option key={preset} value={preset}>
                      {SOUND_LABELS[preset]}
                    </option>
                  ))}
                </select>
                <Button
                  variant="tonal"
                  size="sm"
                  leadingIcon={<VolumeIcon size={16} />}
                  onClick={() => {
                    alertService.previewSound(settings.alarmSoundId);
                  }}
                >
                  Test
                </Button>
              </div>
            </div>

            {/* Timer / Pomodoro Finished Sound */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="deax-timer-sound-select"
                className="md-title-small"
              >
                Timer is finished sound
              </label>
              <div className="flex items-center gap-2">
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
                  className="md-text-input md-body-medium flex-1 px-3.5 py-2.5 cursor-pointer"
                >
                  {SOUND_PRESET_IDS.map((preset) => (
                    <option key={preset} value={preset}>
                      {SOUND_LABELS[preset]}
                    </option>
                  ))}
                </select>
                <Button
                  variant="tonal"
                  size="sm"
                  leadingIcon={<VolumeIcon size={16} />}
                  onClick={() => {
                    alertService.previewSound(settings.timerSoundId);
                  }}
                >
                  Test
                </Button>
              </div>
            </div>

            <Switch
              checked={settings.graduallyIncreaseSound}
              onCheckedChange={(enabled) => {
                controller.setGraduallyIncreaseSound(enabled);
              }}
              label="Gradually increase sound"
              description="Start alerts softly and ramp volume smoothly."
            />

            <hr className="md-divider" />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="md-title-small">Browser Notifications</span>
                <span
                  className="md-body-small"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  Status: {alertState.notificationPermission}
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
          </Card>

          {/* Motion Preference */}
          <Card variant="filled" padding="sm">
            <Switch
              checked={settings.animationsEnabled}
              onCheckedChange={(enabled) => {
                controller.setAnimationsEnabled(enabled);
              }}
              label="Enable animations"
              description="Smooth Material Design 3 motion (also respects OS reduced motion)."
            />
          </Card>

          {/* About App */}
          <Card variant="outlined" padding="md" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="md-title-medium m-0">About Deax Clock</h3>
              <Chip variant="primary">v1.0.0</Chip>
            </div>
            <p
              className="md-body-small m-0"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              100% client-side static Material Design 3 clock suite. All timers, alarms, synthesized Web Audio alerts, and IndexedDB focus statistics stay privately on your device with zero external servers.
            </p>
            <div className="flex items-center justify-between pt-1 md-body-small">
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Author
              </span>
              <a
                href="https://github.com/JustDeax"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
                style={{ color: 'var(--md-sys-color-primary)' }}
              >
                <span>JustDeax</span>
                <ExternalLinkIcon size={13} />
              </a>
            </div>
          </Card>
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
    </>
  );
}
