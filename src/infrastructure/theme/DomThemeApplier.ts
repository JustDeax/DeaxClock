import {
  isHexColor,
  resolveSystemLocale,
  type AppLocale,
  type ResolvedTheme,
} from '../../domain';
import type { ThemeSurfacePort, ThemeSurfaceState } from '../../application';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

const CUSTOM_ACCENT_PROPS = [
  '--md-sys-color-primary',
  '--md-sys-color-on-primary',
  '--md-sys-color-primary-container',
  '--md-sys-color-on-primary-container',
] as const;

interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

function parseHexRgb(hex: string): Rgb {
  const clean = hex.slice(1);
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: Rgb): string {
  const clampByte = (value: number): string =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${clampByte(r)}${clampByte(g)}${clampByte(b)}`.toUpperCase();
}

function mixRgb(a: Rgb, b: Rgb, weightB: number): Rgb {
  const weightA = 1 - weightB;
  return {
    r: a.r * weightA + b.r * weightB,
    g: a.g * weightA + b.g * weightB,
    b: a.b * weightA + b.b * weightB,
  };
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const toLinear = (channel: number): number => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function deriveAccentTokens(
  hex: string,
  theme: ResolvedTheme,
): Readonly<Record<(typeof CUSTOM_ACCENT_PROPS)[number], string>> {
  const base = parseHexRgb(hex);
  const white: Rgb = { r: 255, g: 255, b: 255 };
  const darkInk: Rgb =
    theme === 'amoled'
      ? { r: 0, g: 0, b: 0 }
      : { r: 16, g: 18, b: 24 };

  if (theme === 'dark' || theme === 'amoled') {
    const primary = mixRgb(base, white, 0.35);
    const onPrimary = relativeLuminance(primary) > 0.45 ? darkInk : white;
    const container = mixRgb(base, darkInk, theme === 'amoled' ? 0.5 : 0.42);
    const onContainer = mixRgb(base, white, 0.82);
    return {
      '--md-sys-color-primary': toHex(primary),
      '--md-sys-color-on-primary': toHex(onPrimary),
      '--md-sys-color-primary-container': toHex(container),
      '--md-sys-color-on-primary-container': toHex(onContainer),
    };
  }

  const primary = mixRgb(base, darkInk, 0.1);
  const onPrimary = relativeLuminance(primary) > 0.45 ? darkInk : white;
  const container = mixRgb(base, white, 0.8);
  const onContainer = mixRgb(base, darkInk, 0.65);

  return {
    '--md-sys-color-primary': toHex(primary),
    '--md-sys-color-on-primary': toHex(onPrimary),
    '--md-sys-color-primary-container': toHex(container),
    '--md-sys-color-on-primary-container': toHex(onContainer),
  };
}

export class DomThemeApplier implements ThemeSurfacePort {
  public apply(state: ThemeSurfaceState): void {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    root.lang = state.locale;
    root.dataset['theme'] = state.resolvedTheme;
    root.dataset['palette'] = state.paletteId;
    root.dataset['motion'] = state.animationsEnabled ? 'full' : 'reduced';
    root.style.colorScheme =
      state.resolvedTheme === 'light' ? 'light' : 'dark';

    if (
      state.customAccentHex !== null &&
      isHexColor(state.customAccentHex)
    ) {
      const tokens = deriveAccentTokens(
        state.customAccentHex,
        state.resolvedTheme,
      );
      for (const prop of CUSTOM_ACCENT_PROPS) {
        root.style.setProperty(prop, tokens[prop]);
      }
    } else {
      for (const prop of CUSTOM_ACCENT_PROPS) {
        root.style.removeProperty(prop);
      }
    }
  }

  public getSystemPrefersDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(DARK_MEDIA_QUERY).matches;
  }

  public getSystemLocale(): AppLocale {
    if (typeof navigator === 'undefined') {
      return 'en';
    }
    const preferred =
      navigator.language ||
      (Array.isArray(navigator.languages) ? navigator.languages[0] : undefined);
    return resolveSystemLocale(preferred);
  }

  public subscribeSystemPrefersDark(
    listener: (prefersDark: boolean) => void,
  ): () => void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => undefined;
    }

    const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    const onChange = (event: MediaQueryListEvent): void => {
      listener(event.matches);
    };

    mediaQuery.addEventListener('change', onChange);
    return () => {
      mediaQuery.removeEventListener('change', onChange);
    };
  }
}
