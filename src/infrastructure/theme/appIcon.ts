import {
  isHexColor,
  type PaletteId,
  type ResolvedTheme,
} from '../../domain';
import type { ThemeSurfaceState } from '../../application';
import clockIconTemplateSvg from './clock-icon-template.svg?raw';

export const CUSTOM_ACCENT_PROPS = [
  '--md-sys-color-primary',
  '--md-sys-color-on-primary',
  '--md-sys-color-primary-container',
  '--md-sys-color-on-primary-container',
] as const;

export type CustomAccentProp = (typeof CUSTOM_ACCENT_PROPS)[number];

export interface AppIconColors {
  readonly surface: string;
  readonly primary: string;
  readonly primaryContainer: string;
  readonly onPrimaryContainer: string;
}

export interface PaletteIconTokenPair {
  readonly light: AppIconColors;
  readonly dark: AppIconColors;
}

export interface RenderClockIconOptions {
  readonly size?: number;
  readonly background?: string | null;
  readonly safeZoneScale?: number;
}

export const AMOLED_SURFACE_HEX = '#000000';
export const DEFAULT_APPLE_TOUCH_SAFE_ZONE_SCALE = 0.78;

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
): Readonly<Record<CustomAccentProp, string>> {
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

export const PALETTE_ICON_TOKENS: Readonly<
  Record<PaletteId, PaletteIconTokenPair>
> = {
  indigo: {
    light: {
      surface: '#F9F9FF',
      primary: '#43599B',
      primaryContainer: '#DBE1FF',
      onPrimaryContainer: '#00174B',
    },
    dark: {
      surface: '#111319',
      primary: '#B4C5FF',
      primaryContainer: '#2A4182',
      onPrimaryContainer: '#DBE1FF',
    },
  },
  teal: {
    light: {
      surface: '#F4FBFA',
      primary: '#006A6A',
      primaryContainer: '#9CF1F0',
      onPrimaryContainer: '#002020',
    },
    dark: {
      surface: '#0E1515',
      primary: '#80D5D4',
      primaryContainer: '#004F50',
      onPrimaryContainer: '#9CF1F0',
    },
  },
  sage: {
    light: {
      surface: '#F7FBF2',
      primary: '#3E6837',
      primaryContainer: '#C2F0B4',
      onPrimaryContainer: '#002202',
    },
    dark: {
      surface: '#111410',
      primary: '#A6D39A',
      primaryContainer: '#295024',
      onPrimaryContainer: '#C2F0B4',
    },
  },
  rose: {
    light: {
      surface: '#FFF8F6',
      primary: '#934B30',
      primaryContainer: '#FFDBCE',
      onPrimaryContainer: '#380D00',
    },
    dark: {
      surface: '#151210',
      primary: '#FFB59A',
      primaryContainer: '#74341C',
      onPrimaryContainer: '#FFDBCE',
    },
  },
  amber: {
    light: {
      surface: '#FFF8F1',
      primary: '#7C5800',
      primaryContainer: '#FFDF9E',
      onPrimaryContainer: '#271900',
    },
    dark: {
      surface: '#16130E',
      primary: '#F2C05A',
      primaryContainer: '#5E4200',
      onPrimaryContainer: '#FFDF9E',
    },
  },
  violet: {
    light: {
      surface: '#FFF7FA',
      primary: '#824B75',
      primaryContainer: '#FFD7F3',
      onPrimaryContainer: '#35072D',
    },
    dark: {
      surface: '#161115',
      primary: '#F3B0E1',
      primaryContainer: '#68335C',
      onPrimaryContainer: '#FFD7F3',
    },
  },
  ocean: {
    light: {
      surface: '#F7F9FF',
      primary: '#006399',
      primaryContainer: '#CCE5FF',
      onPrimaryContainer: '#001D31',
    },
    dark: {
      surface: '#0E141A',
      primary: '#96CCFF',
      primaryContainer: '#004A75',
      onPrimaryContainer: '#CCE5FF',
    },
  },
  emerald: {
    light: {
      surface: '#F4FBF6',
      primary: '#006C4C',
      primaryContainer: '#89F8C7',
      onPrimaryContainer: '#002115',
    },
    dark: {
      surface: '#0E1512',
      primary: '#6CDBAC',
      primaryContainer: '#005138',
      onPrimaryContainer: '#89F8C7',
    },
  },
  coral: {
    light: {
      surface: '#FFF8F6',
      primary: '#AD3316',
      primaryContainer: '#FFDBD1',
      onPrimaryContainer: '#3B0900',
    },
    dark: {
      surface: '#19110F',
      primary: '#FFB4A0',
      primaryContainer: '#8B1E02',
      onPrimaryContainer: '#FFDBD1',
    },
  },
  crimson: {
    light: {
      surface: '#FFF8F8',
      primary: '#A92C4A',
      primaryContainer: '#FFD9DF',
      onPrimaryContainer: '#3F0014',
    },
    dark: {
      surface: '#191113',
      primary: '#FFB2BE',
      primaryContainer: '#881234',
      onPrimaryContainer: '#FFD9DF',
    },
  },
  lavender: {
    light: {
      surface: '#FAF8FF',
      primary: '#5E4DB2',
      primaryContainer: '#E6DEFF',
      onPrimaryContainer: '#1B0160',
    },
    dark: {
      surface: '#13111A',
      primary: '#CABFFF',
      primaryContainer: '#463598',
      onPrimaryContainer: '#E6DEFF',
    },
  },
  slate: {
    light: {
      surface: '#F7F9FB',
      primary: '#465D71',
      primaryContainer: '#C9E6FF',
      onPrimaryContainer: '#001E2E',
    },
    dark: {
      surface: '#111417',
      primary: '#AECAE2',
      primaryContainer: '#2F4658',
      onPrimaryContainer: '#C9E6FF',
    },
  },
};

export function resolveAppIconColors(
  state: Pick<
    ThemeSurfaceState,
    'resolvedTheme' | 'paletteId' | 'customAccentHex'
  >,
  preDerivedAccentTokens?: Readonly<Record<CustomAccentProp, string>>,
): AppIconColors {
  const paletteTokens = PALETTE_ICON_TOKENS[state.paletteId];
  const base =
    state.resolvedTheme === 'light' ? paletteTokens.light : paletteTokens.dark;
  const surface =
    state.resolvedTheme === 'amoled' ? AMOLED_SURFACE_HEX : base.surface;

  if (state.customAccentHex !== null && isHexColor(state.customAccentHex)) {
    const derived =
      preDerivedAccentTokens ??
      deriveAccentTokens(state.customAccentHex, state.resolvedTheme);
    return {
      surface,
      primary: derived['--md-sys-color-primary'],
      primaryContainer: derived['--md-sys-color-primary-container'],
      onPrimaryContainer: derived['--md-sys-color-on-primary-container'],
    };
  }

  return {
    surface,
    primary: base.primary,
    primaryContainer: base.primaryContainer,
    onPrimaryContainer: base.onPrimaryContainer,
  };
}

function extractSvgInnerContent(svgMarkup: string): string {
  const openEnd = svgMarkup.indexOf('>');
  const closeStart = svgMarkup.lastIndexOf('</svg>');
  if (openEnd === -1 || closeStart === -1 || closeStart <= openEnd) {
    return svgMarkup;
  }
  return svgMarkup.slice(openEnd + 1, closeStart).trim();
}

export function renderThemedClockIconSvg(
  colors: AppIconColors,
  options?: RenderClockIconOptions,
): string {
  const roleColors: Readonly<Record<string, string>> = {
    container: colors.primaryContainer,
    primary: colors.primary,
    'on-container': colors.onPrimaryContainer,
  };

  const rawInner = extractSvgInnerContent(clockIconTemplateSvg);
  const recoloredInner = rawInner.replace(
    /<(path|rect)\b[^>]*\/?>/g,
    (tag: string): string => {
      const roleMatch = /\bdata-role="([^"]+)"/.exec(tag);
      const role = roleMatch?.[1];
      if (role === undefined) {
        return tag;
      }
      const roleColor = roleColors[role];
      if (roleColor === undefined) {
        return tag;
      }
      return tag
        .replace(/\bfill="currentColor"/, `fill="${roleColor}"`)
        .replace(/\s*\bfill-opacity="[^"]*"/g, '');
    },
  );

  const sizeAttrs =
    options?.size !== undefined
      ? ` width="${options.size}" height="${options.size}"`
      : '';

  const background =
    typeof options?.background === 'string' &&
    options.background.trim().length > 0
      ? options.background.trim()
      : null;

  if (background !== null) {
    const scale = options?.safeZoneScale ?? DEFAULT_APPLE_TOUCH_SAFE_ZONE_SCALE;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttrs} viewBox="0 0 24 24" fill="none">`,
      `  <rect width="24" height="24" fill="${background}" />`,
      `  <g transform="translate(12 12) scale(${scale}) translate(-12 -12)">`,
      recoloredInner
        .split('\n')
        .map((line) => `    ${line.trim()}`)
        .join('\n'),
      '  </g>',
      '</svg>',
    ].join('\n');
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttrs} viewBox="0 0 24 24" fill="none">`,
    recoloredInner
      .split('\n')
      .map((line) => `  ${line.trim()}`)
      .join('\n'),
    '</svg>',
  ].join('\n');
}

export function buildSvgDataUrl(svgMarkup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}
