import type { ReactNode } from 'react';
import type {
  AppShellController,
  AppShellState,
  DockPosition,
  PaletteId,
  TabId,
  ThemeMode,
} from '../../application';
import {
  Button,
  Card,
  CheckIcon,
  Chip,
  ExternalLinkIcon,
  ModalWindow,
  MonitorIcon,
  MoonIcon,
  SegmentedButton,
  SunIcon,
  Switch,
} from '../../ui';

export interface SettingsWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly state: AppShellState;
  readonly controller: AppShellController;
}

interface PaletteDescriptor {
  readonly id: PaletteId;
  readonly label: string;
  readonly primary: string;
  readonly container: string;
  readonly surface: string;
}

const PALETTE_DESCRIPTORS: readonly PaletteDescriptor[] = [
  { id: 'indigo', label: 'Indigo', primary: '#4355B9', container: '#DEE0FF', surface: '#F5F2FA' },
  { id: 'teal', label: 'Teal', primary: '#006A6A', container: '#9CF1F0', surface: '#EFF5F4' },
  { id: 'sage', label: 'Sage', primary: '#3A693B', container: '#BBF0B6', surface: '#F1F5EC' },
  { id: 'rose', label: 'Rose', primary: '#984061', container: '#FFD9E2', surface: '#FDF0F2' },
  { id: 'amber', label: 'Amber', primary: '#855400', container: '#FFDDB5', surface: '#FCF2E7' },
  { id: 'violet', label: 'Violet', primary: '#6750A4', container: '#EADDFF', surface: '#F7F2FA' },
];

const THEME_OPTIONS: readonly {
  readonly value: ThemeMode;
  readonly label: string;
  readonly icon: ReactNode;
}[] = [
  { value: 'system', label: 'System', icon: <MonitorIcon size={16} /> },
  { value: 'light', label: 'Light', icon: <SunIcon size={16} /> },
  { value: 'dark', label: 'Dark', icon: <MoonIcon size={16} /> },
];

const DOCK_OPTIONS: readonly { readonly value: DockPosition; readonly label: string }[] = [
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'top', label: 'Top' },
];

const START_PAGE_OPTIONS: readonly { readonly value: TabId; readonly label: string }[] = [
  { value: 'world-clock', label: 'World Clock' },
  { value: 'timer', label: 'Timer' },
  { value: 'pomodoro', label: 'Pomodoro' },
  { value: 'stopwatch', label: 'Stopwatch' },
  { value: 'alarm', label: 'Alarm' },
];

export function SettingsWindow({
  open,
  onClose,
  state,
  controller,
}: SettingsWindowProps) {
  const { settings } = state;

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Settings"
      subtitle="Appearance, layout, and local preferences"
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
          <Button variant="filled" size="md" onClick={onClose}>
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

        {/* M3 Color Palette */}
        <div className="flex flex-col gap-2.5">
          <h3 className="md-title-medium m-0">Color Scheme</h3>
          <div
            role="radiogroup"
            aria-label="Material Design 3 color palette"
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
          >
            {PALETTE_DESCRIPTORS.map((palette) => {
              const selected = settings.paletteId === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    controller.setPaletteId(palette.id);
                  }}
                  className="md-state-layer flex items-center gap-3 rounded-2xl p-3 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? 'var(--md-sys-color-primary-container)'
                      : 'var(--md-sys-color-surface-container)',
                    color: selected
                      ? 'var(--md-sys-color-on-primary-container)'
                      : 'var(--md-sys-color-on-surface)',
                    border: selected
                      ? '2px solid var(--md-sys-color-primary)'
                      : '1px solid var(--md-sys-color-outline-variant)',
                  }}
                >
                  <span
                    className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(${palette.primary} 0deg 180deg, ${palette.container} 180deg 300deg, ${palette.surface} 300deg 360deg)`,
                      border: '1px solid var(--md-sys-color-outline-variant)',
                    }}
                  >
                    {selected && (
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: 'var(--md-sys-color-primary)',
                          color: 'var(--md-sys-color-on-primary)',
                        }}
                      >
                        <CheckIcon size={12} />
                      </span>
                    )}
                  </span>
                  <span className="md-label-large">{palette.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigation Dock Side */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-0.5">
            <h3 className="md-title-medium m-0">Navigation Position</h3>
            <p
              className="md-body-small m-0"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Dock the floating Material Design 3 navigation panel to any side on desktop.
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

        {/* Start Page */}
        <div className="flex flex-col gap-2.5">
          <label htmlFor="deax-start-page-select" className="md-title-medium">
            Start Page
          </label>
          <select
            id="deax-start-page-select"
            value={settings.startPage}
            onChange={(event) => {
              const selectedValue = event.target.value;
              const match = START_PAGE_OPTIONS.find(
                (option) => option.value === selectedValue,
              );
              if (match !== undefined) {
                controller.setStartPage(match.value);
              }
            }}
            className="w-full rounded-2xl px-4 py-3 md-body-large cursor-pointer"
            style={{
              backgroundColor: 'var(--md-sys-color-surface-container)',
              color: 'var(--md-sys-color-on-surface)',
              border: '1px solid var(--md-sys-color-outline)',
            }}
          >
            {START_PAGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Motion Switch */}
        <Card variant="filled" padding="sm">
          <Switch
            checked={settings.animationsEnabled}
            onCheckedChange={(enabled) => {
              controller.setAnimationsEnabled(enabled);
            }}
            label="Enable animations"
            description="Smooth Material Design 3 transitions (also honors OS reduced motion)."
          />
        </Card>

        {/* Future Sound & About Placeholder */}
        <Card variant="outlined" padding="sm" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="md-title-small">Audio &amp; Alerts</span>
            <Chip>Upcoming</Chip>
          </div>
          <p
            className="md-body-small m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Alarm sound presets, timer completion chimes, and gradual volume ramp will be configurable here.
          </p>
        </Card>

        <div
          className="flex flex-wrap items-center justify-between gap-2 pt-2 md-body-small"
          style={{
            borderTop: '1px solid var(--md-sys-color-outline-variant)',
            color: 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          <span>Deax Clock · 100% Client-Side Static App</span>
          <a
            href="https://github.com/JustDeax"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
            style={{ color: 'var(--md-sys-color-primary)' }}
          >
            <span>By JustDeax</span>
            <ExternalLinkIcon size={13} />
          </a>
        </div>
      </div>
    </ModalWindow>
  );
}
