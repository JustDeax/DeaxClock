import {
  SCHEMA_VERSION,
  err,
  isDockPosition,
  isHexColor,
  isPlainObject,
  isTabId,
  ok,
  type DockPosition,
  type Result,
  type SchemaVersion,
  type TabId,
  type TimestampMs,
  type ValidationError,
} from '../shared';

export const THEME_MODES = ['system', 'light', 'dark', 'amoled'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export type ResolvedTheme = 'light' | 'dark' | 'amoled';

export const PALETTE_IDS = [
  'indigo',
  'teal',
  'sage',
  'rose',
  'amber',
  'violet',
  'ocean',
  'emerald',
  'coral',
  'crimson',
  'lavender',
  'slate',
] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

export const SUPPORTED_LOCALES = ['en', 'ru'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const SOUND_PRESET_IDS = [
  'chime',
  'bell',
  'pulse',
  'marimba',
  'gentle',
] as const;
export type SoundPresetId = (typeof SOUND_PRESET_IDS)[number];

export interface AppSettings {
  readonly schemaVersion: SchemaVersion;
  readonly locale: AppLocale;
  readonly themeMode: ThemeMode;
  readonly paletteId: PaletteId;
  readonly customAccentHex: string | null;
  readonly startPage: TabId;
  readonly navPosition: DockPosition;
  readonly animationsEnabled: boolean;
  readonly snowfallEnabled: boolean;
  readonly showWorldClockSeconds: boolean;
  readonly alarmSoundId: SoundPresetId;
  readonly timerSoundId: SoundPresetId;
  readonly graduallyIncreaseSound: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  schemaVersion: SCHEMA_VERSION,
  locale: 'en',
  themeMode: 'system',
  paletteId: 'indigo',
  customAccentHex: null,
  startPage: 'world-clock',
  navPosition: 'bottom',
  animationsEnabled: true,
  snowfallEnabled: false,
  showWorldClockSeconds: true,
  alarmSoundId: 'chime',
  timerSoundId: 'bell',
  graduallyIncreaseSound: true,
};

export function isAppLocale(value: unknown): value is AppLocale {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

export function resolveSystemLocale(
  rawLanguage: string | null | undefined,
): AppLocale {
  if (typeof rawLanguage !== 'string') {
    return 'en';
  }
  const primary = rawLanguage.trim().toLowerCase().split(/[-_]/)[0];
  return primary === 'ru' ? 'ru' : 'en';
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && (PALETTE_IDS as readonly string[]).includes(value);
}

export function isSoundPresetId(value: unknown): value is SoundPresetId {
  return (
    typeof value === 'string' &&
    (SOUND_PRESET_IDS as readonly string[]).includes(value)
  );
}

export function resolveTheme(
  mode: ThemeMode,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (mode === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return mode;
}

export function isSnowfallSeason(
  nowMs: TimestampMs,
  timeZone?: string,
): boolean {
  if (!Number.isFinite(nowMs)) {
    return false;
  }

  let month: number;
  let day: number;

  const trimmedTimeZone = timeZone?.trim();
  if (trimmedTimeZone !== undefined && trimmedTimeZone.length > 0) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: trimmedTimeZone,
        month: 'numeric',
        day: 'numeric',
      }).formatToParts(new Date(nowMs));

      const monthPart = parts.find((part) => part.type === 'month')?.value;
      const dayPart = parts.find((part) => part.type === 'day')?.value;
      const parsedMonth =
        monthPart !== undefined ? Number.parseInt(monthPart, 10) : Number.NaN;
      const parsedDay =
        dayPart !== undefined ? Number.parseInt(dayPart, 10) : Number.NaN;

      if (Number.isFinite(parsedMonth) && Number.isFinite(parsedDay)) {
        month = parsedMonth;
        day = parsedDay;
      } else {
        const d = new Date(nowMs);
        month = d.getMonth() + 1;
        day = d.getDate();
      }
    } catch (error: unknown) {
      void error;
      const d = new Date(nowMs);
      month = d.getMonth() + 1;
      day = d.getDate();
    }
  } else {
    const d = new Date(nowMs);
    month = d.getMonth() + 1;
    day = d.getDate();
  }

  return month === 12 || month === 1 || (month === 2 && day === 1);
}

export function validateAppSettings(
  raw: unknown,
  fallbackLocale: AppLocale = DEFAULT_APP_SETTINGS.locale,
  defaultSnowfallEnabled: boolean = DEFAULT_APP_SETTINGS.snowfallEnabled,
): Result<AppSettings, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_SETTINGS_OBJECT',
      message: 'Settings payload must be a JSON object.',
    });
  }

  if (
    raw['schemaVersion'] !== undefined &&
    raw['schemaVersion'] !== SCHEMA_VERSION
  ) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported settings schema version: ${String(raw['schemaVersion'])}`,
      field: 'schemaVersion',
    });
  }

  const locale = isAppLocale(raw['locale']) ? raw['locale'] : fallbackLocale;

  const themeMode = isThemeMode(raw['themeMode'])
    ? raw['themeMode']
    : DEFAULT_APP_SETTINGS.themeMode;

  const paletteId = isPaletteId(raw['paletteId'])
    ? raw['paletteId']
    : DEFAULT_APP_SETTINGS.paletteId;

  const rawCustomAccent = raw['customAccentHex'];
  const customAccentHex =
    rawCustomAccent === null || rawCustomAccent === undefined
      ? null
      : isHexColor(rawCustomAccent)
        ? rawCustomAccent.toUpperCase()
        : null;

  const startPage = isTabId(raw['startPage'])
    ? raw['startPage']
    : DEFAULT_APP_SETTINGS.startPage;

  const navPosition = isDockPosition(raw['navPosition'])
    ? raw['navPosition']
    : DEFAULT_APP_SETTINGS.navPosition;

  const animationsEnabled =
    typeof raw['animationsEnabled'] === 'boolean'
      ? raw['animationsEnabled']
      : DEFAULT_APP_SETTINGS.animationsEnabled;

  const snowfallEnabled =
    typeof raw['snowfallEnabled'] === 'boolean'
      ? raw['snowfallEnabled']
      : defaultSnowfallEnabled;

  const showWorldClockSeconds =
    typeof raw['showWorldClockSeconds'] === 'boolean'
      ? raw['showWorldClockSeconds']
      : DEFAULT_APP_SETTINGS.showWorldClockSeconds;

  const alarmSoundId = isSoundPresetId(raw['alarmSoundId'])
    ? raw['alarmSoundId']
    : DEFAULT_APP_SETTINGS.alarmSoundId;

  const timerSoundId = isSoundPresetId(raw['timerSoundId'])
    ? raw['timerSoundId']
    : DEFAULT_APP_SETTINGS.timerSoundId;

  const graduallyIncreaseSound =
    typeof raw['graduallyIncreaseSound'] === 'boolean'
      ? raw['graduallyIncreaseSound']
      : DEFAULT_APP_SETTINGS.graduallyIncreaseSound;

  return ok({
    schemaVersion: SCHEMA_VERSION,
    locale,
    themeMode,
    paletteId,
    customAccentHex,
    startPage,
    navPosition,
    animationsEnabled,
    snowfallEnabled,
    showWorldClockSeconds,
    alarmSoundId,
    timerSoundId,
    graduallyIncreaseSound,
  });
}
