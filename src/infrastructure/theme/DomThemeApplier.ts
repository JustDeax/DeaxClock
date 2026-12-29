import {
  isHexColor,
  resolveSystemLocale,
  type AppLocale,
} from '../../domain';
import type { ThemeSurfacePort, ThemeSurfaceState } from '../../application';
import {
  CUSTOM_ACCENT_PROPS,
  DEFAULT_APPLE_TOUCH_SAFE_ZONE_SCALE,
  buildSvgDataUrl,
  deriveAccentTokens,
  renderThemedClockIconSvg,
  resolveAppIconColors,
  type AppIconColors,
  type CustomAccentProp,
} from './appIcon';

export { deriveAccentTokens } from './appIcon';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
const APPLE_TOUCH_ICON_SIZE = 180;
const DEFAULT_APPLE_TOUCH_DEBOUNCE_MS = 120;

export interface DomThemeApplierOptions {
  readonly doc?: Document;
  readonly createImage?: () => HTMLImageElement;
  readonly appleTouchDebounceMs?: number;
}

export class DomThemeApplier implements ThemeSurfacePort {
  private readonly doc?: Document;
  private readonly createImage?: () => HTMLImageElement;
  private readonly appleTouchDebounceMs: number;
  private lastIconSignature: string | null = null;
  private appleIconRenderSeq = 0;
  private appleIconTimerId: ReturnType<typeof setTimeout> | null = null;

  public constructor(options?: DomThemeApplierOptions) {
    this.doc = options?.doc;
    this.createImage = options?.createImage;
    this.appleTouchDebounceMs =
      options?.appleTouchDebounceMs ?? DEFAULT_APPLE_TOUCH_DEBOUNCE_MS;
  }

  public apply(state: ThemeSurfaceState): void {
    const doc =
      this.doc ?? (typeof document !== 'undefined' ? document : undefined);
    if (doc === undefined) {
      return;
    }

    const root = doc.documentElement;
    root.lang = state.locale;
    root.dataset['theme'] = state.resolvedTheme;
    root.dataset['palette'] = state.paletteId;
    root.dataset['motion'] = state.animationsEnabled ? 'full' : 'reduced';
    root.style.colorScheme =
      state.resolvedTheme === 'light' ? 'light' : 'dark';

    let derivedTokens: Readonly<Record<CustomAccentProp, string>> | undefined;
    if (
      state.customAccentHex !== null &&
      isHexColor(state.customAccentHex)
    ) {
      derivedTokens = deriveAccentTokens(
        state.customAccentHex,
        state.resolvedTheme,
      );
      for (const prop of CUSTOM_ACCENT_PROPS) {
        root.style.setProperty(prop, derivedTokens[prop]);
      }
    } else {
      for (const prop of CUSTOM_ACCENT_PROPS) {
        root.style.removeProperty(prop);
      }
    }

    const colors = resolveAppIconColors(state, derivedTokens);
    this.updateThemeColorMeta(doc, colors.surface);

    const signature = `${colors.surface}|${colors.primary}|${colors.primaryContainer}|${colors.onPrimaryContainer}`;
    if (signature === this.lastIconSignature) {
      return;
    }
    this.lastIconSignature = signature;

    const faviconSvg = renderThemedClockIconSvg(colors);
    this.updateFaviconLink(doc, buildSvgDataUrl(faviconSvg));
    this.scheduleAppleTouchIcon(doc, colors);
  }

  public getSystemPrefersDark(): boolean {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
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
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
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

  private updateThemeColorMeta(doc: Document, surfaceColor: string): void {
    let meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta === null && doc.head !== null) {
      meta = doc.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      doc.head.appendChild(meta);
    }
    if (meta !== null) {
      meta.setAttribute('content', surfaceColor);
    }
  }

  private updateFaviconLink(doc: Document, dataUrl: string): void {
    let link = doc.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link === null && doc.head !== null) {
      link = doc.createElement('link');
      link.setAttribute('rel', 'icon');
      doc.head.appendChild(link);
    }
    if (link !== null) {
      link.setAttribute('type', 'image/svg+xml');
      link.setAttribute('href', dataUrl);
    }
  }

  private updateAppleTouchIconLink(doc: Document, dataUrl: string): void {
    let link = doc.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]',
    );
    if (link === null && doc.head !== null) {
      link = doc.createElement('link');
      link.setAttribute('rel', 'apple-touch-icon');
      doc.head.appendChild(link);
    }
    if (link !== null) {
      link.setAttribute('href', dataUrl);
    }
  }

  private scheduleAppleTouchIcon(doc: Document, colors: AppIconColors): void {
    const seq = ++this.appleIconRenderSeq;
    if (this.appleIconTimerId !== null) {
      clearTimeout(this.appleIconTimerId);
      this.appleIconTimerId = null;
    }

    if (this.appleTouchDebounceMs <= 0) {
      this.renderAppleTouchIcon(doc, colors, seq);
      return;
    }

    this.appleIconTimerId = setTimeout(() => {
      this.appleIconTimerId = null;
      if (seq === this.appleIconRenderSeq) {
        this.renderAppleTouchIcon(doc, colors, seq);
      }
    }, this.appleTouchDebounceMs);
  }

  private renderAppleTouchIcon(
    doc: Document,
    colors: AppIconColors,
    seq: number,
  ): void {
    const img =
      this.createImage !== undefined
        ? this.createImage()
        : typeof Image !== 'undefined'
          ? new Image()
          : null;
    if (img === null) {
      return;
    }

    const appleSvg = renderThemedClockIconSvg(colors, {
      size: APPLE_TOUCH_ICON_SIZE,
      background: colors.surface,
      safeZoneScale: DEFAULT_APPLE_TOUCH_SAFE_ZONE_SCALE,
    });

    img.onload = (): void => {
      if (seq !== this.appleIconRenderSeq) {
        return;
      }
      try {
        const canvas = doc.createElement('canvas');
        canvas.width = APPLE_TOUCH_ICON_SIZE;
        canvas.height = APPLE_TOUCH_ICON_SIZE;
        const ctx = canvas.getContext('2d');
        if (ctx === null) {
          return;
        }
        ctx.drawImage(
          img,
          0,
          0,
          APPLE_TOUCH_ICON_SIZE,
          APPLE_TOUCH_ICON_SIZE,
        );
        const pngDataUrl = canvas.toDataURL('image/png');
        if (pngDataUrl.startsWith('data:image/png')) {
          this.updateAppleTouchIconLink(doc, pngDataUrl);
        }
      } catch (renderErr) {
        console.warn('Failed to rasterize themed apple-touch-icon:', renderErr);
      }
    };

    img.onerror = (): void => {
      if (seq === this.appleIconRenderSeq) {
        console.warn('Failed to load themed apple-touch-icon SVG.');
      }
    };

    img.src = buildSvgDataUrl(appleSvg);
  }
}
