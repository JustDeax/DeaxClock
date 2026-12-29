import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { PALETTE_IDS, type PaletteId } from '../../domain';
import type { ThemeSurfaceState } from '../../application';
import {
  AMOLED_SURFACE_HEX,
  DomThemeApplier,
  PALETTE_ICON_TOKENS,
  buildSvgDataUrl,
  deriveAccentTokens,
  renderThemedClockIconSvg,
  resolveAppIconColors,
} from '../index';

const REPO_ROOT = process.cwd();
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function extractCssBlock(css: string, selectorSnippet: string): string {
  const idx = css.indexOf(selectorSnippet);
  if (idx === -1) {
    throw new Error(`Selector snippet not found in tokens.css: ${selectorSnippet}`);
  }
  const openBrace = css.indexOf('{', idx);
  const closeBrace = css.indexOf('}', openBrace);
  if (openBrace === -1 || closeBrace === -1) {
    throw new Error(`Unclosed CSS block for: ${selectorSnippet}`);
  }
  return css.slice(openBrace + 1, closeBrace);
}

function extractCssVar(block: string, varName: string): string {
  const regex = new RegExp(`${varName}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`);
  const match = regex.exec(block);
  const value = match?.[1];
  if (value === undefined) {
    throw new Error(`CSS variable ${varName} not found in block`);
  }
  return value.toUpperCase();
}

interface FakeElement {
  readonly tagName: string;
  readonly attributes: Map<string, string>;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
}

interface FakeImageInstance {
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

interface FakeCanvasRecord {
  width: number;
  height: number;
  readonly drawCalls: ReadonlyArray<{
    readonly image: unknown;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
  }>;
  readonly dataUrl: string;
}

function createFakeElement(tagName: string): FakeElement {
  const attributes = new Map<string, string>();
  return {
    tagName: tagName.toLowerCase(),
    attributes,
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
  };
}

function createFakeDom(options?: {
  readonly preseedHead?: boolean;
  readonly canvas2dAvailable?: boolean;
}): {
  readonly doc: Document;
  readonly root: {
    lang: string;
    dataset: Record<string, string>;
    style: {
      colorScheme: string;
      props: Map<string, string>;
    };
  };
  readonly headElements: FakeElement[];
  readonly images: FakeImageInstance[];
  readonly canvases: FakeCanvasRecord[];
  readonly createImage: () => HTMLImageElement;
  getHeadElement(selector: 'meta[name="theme-color"]' | 'link[rel="icon"]' | 'link[rel="apple-touch-icon"]' | 'link[rel="manifest"]'): FakeElement | null;
} {
  const headElements: FakeElement[] = [];
  const images: FakeImageInstance[] = [];
  const canvases: FakeCanvasRecord[] = [];
  const props = new Map<string, string>();

  const root = {
    lang: 'en',
    dataset: {} as Record<string, string>,
    style: {
      colorScheme: 'light',
      props,
      setProperty(name: string, value: string) {
        props.set(name, value);
      },
      removeProperty(name: string) {
        props.delete(name);
      },
    },
  };

  if (options?.preseedHead !== false) {
    const manifestLink = createFakeElement('link');
    manifestLink.setAttribute('rel', 'manifest');
    manifestLink.setAttribute('href', './manifest.webmanifest');
    headElements.push(manifestLink);

    const iconLink = createFakeElement('link');
    iconLink.setAttribute('rel', 'icon');
    iconLink.setAttribute('type', 'image/svg+xml');
    iconLink.setAttribute('href', './favicon.svg');
    headElements.push(iconLink);

    const appleLink = createFakeElement('link');
    appleLink.setAttribute('rel', 'apple-touch-icon');
    appleLink.setAttribute('href', './icon-192-maskable.png');
    headElements.push(appleLink);

    const themeMeta = createFakeElement('meta');
    themeMeta.setAttribute('name', 'theme-color');
    themeMeta.setAttribute('content', '#F9F9FF');
    headElements.push(themeMeta);
  }

  function findHeadElement(selector: string): FakeElement | null {
    if (selector === 'meta[name="theme-color"]') {
      return (
        headElements.find(
          (el) =>
            el.tagName === 'meta' && el.getAttribute('name') === 'theme-color',
        ) ?? null
      );
    }
    if (selector === 'link[rel="icon"]') {
      return (
        headElements.find(
          (el) => el.tagName === 'link' && el.getAttribute('rel') === 'icon',
        ) ?? null
      );
    }
    if (selector === 'link[rel="apple-touch-icon"]') {
      return (
        headElements.find(
          (el) =>
            el.tagName === 'link' &&
            el.getAttribute('rel') === 'apple-touch-icon',
        ) ?? null
      );
    }
    if (selector === 'link[rel="manifest"]') {
      return (
        headElements.find(
          (el) =>
            el.tagName === 'link' && el.getAttribute('rel') === 'manifest',
        ) ?? null
      );
    }
    return null;
  }

  const head = {
    appendChild(el: FakeElement) {
      headElements.push(el);
      return el;
    },
  };

  let canvasCounter = 0;
  const doc = {
    documentElement: root,
    head,
    querySelector(selector: string) {
      return findHeadElement(selector);
    },
    createElement(tag: string) {
      if (tag.toLowerCase() === 'canvas') {
        const idx = ++canvasCounter;
        const drawCalls: Array<{
          readonly image: unknown;
          readonly x: number;
          readonly y: number;
          readonly w: number;
          readonly h: number;
        }> = [];
        let lastSrc = '';
        const record: FakeCanvasRecord = {
          width: 0,
          height: 0,
          drawCalls,
          dataUrl: '',
        };
        const canvas = {
          get width() {
            return record.width;
          },
          set width(value: number) {
            record.width = value;
          },
          get height() {
            return record.height;
          },
          set height(value: number) {
            record.height = value;
          },
          getContext(kind: string) {
            if (kind !== '2d' || options?.canvas2dAvailable === false) {
              return null;
            }
            return {
              drawImage(
                image: FakeImageInstance,
                x: number,
                y: number,
                w: number,
                h: number,
              ) {
                lastSrc = image.src;
                drawCalls.push({ image, x, y, w, h });
              },
            };
          },
          toDataURL(mime: string) {
            const payload = Buffer.from(`${idx}:${lastSrc}`).toString('base64');
            const url = `data:${mime};base64,${payload}`;
            (record as { dataUrl: string }).dataUrl = url;
            return url;
          },
        };
        canvases.push(record);
        return canvas;
      }
      return createFakeElement(tag);
    },
  } as unknown as Document;

  const createImage = (): HTMLImageElement => {
    const img: FakeImageInstance = {
      src: '',
      onload: null,
      onerror: null,
    };
    images.push(img);
    return img as unknown as HTMLImageElement;
  };

  return {
    doc,
    root,
    headElements,
    images,
    canvases,
    createImage,
    getHeadElement: findHeadElement,
  };
}

function makeState(overrides?: Partial<ThemeSurfaceState>): ThemeSurfaceState {
  return {
    resolvedTheme: 'light',
    paletteId: 'indigo',
    customAccentHex: null,
    animationsEnabled: true,
    locale: 'en',
    ...overrides,
  };
}

describe('infrastructure/appIcon tokens & color resolution', () => {
  it('matches all 12 palettes (light and dark) and AMOLED surface in src/ui/styles/tokens.css', () => {
    const tokensCss = readFileSync(
      resolve(REPO_ROOT, 'src/ui/styles/tokens.css'),
      'utf-8',
    );

    for (const paletteId of PALETTE_IDS) {
      const lightBlock = extractCssBlock(
        tokensCss,
        `:root[data-theme='light'][data-palette='${paletteId}']`,
      );
      const darkBlock = extractCssBlock(
        tokensCss,
        `:root[data-theme='dark'][data-palette='${paletteId}']`,
      );

      const expectedLight = {
        surface: extractCssVar(lightBlock, '--md-sys-color-surface'),
        primary: extractCssVar(lightBlock, '--md-sys-color-primary'),
        primaryContainer: extractCssVar(
          lightBlock,
          '--md-sys-color-primary-container',
        ),
        onPrimaryContainer: extractCssVar(
          lightBlock,
          '--md-sys-color-on-primary-container',
        ),
      };
      const expectedDark = {
        surface: extractCssVar(darkBlock, '--md-sys-color-surface'),
        primary: extractCssVar(darkBlock, '--md-sys-color-primary'),
        primaryContainer: extractCssVar(
          darkBlock,
          '--md-sys-color-primary-container',
        ),
        onPrimaryContainer: extractCssVar(
          darkBlock,
          '--md-sys-color-on-primary-container',
        ),
      };

      expect(PALETTE_ICON_TOKENS[paletteId].light).toEqual(expectedLight);
      expect(PALETTE_ICON_TOKENS[paletteId].dark).toEqual(expectedDark);
    }

    const amoledBlock = extractCssBlock(
      tokensCss,
      ":root[data-theme='amoled'][data-palette]",
    );
    expect(extractCssVar(amoledBlock, '--md-sys-color-surface')).toBe(
      AMOLED_SURFACE_HEX,
    );
  });

  it('resolves light, dark, amoled, and customAccentHex icon colors accurately', () => {
    expect(
      resolveAppIconColors({
        resolvedTheme: 'light',
        paletteId: 'teal',
        customAccentHex: null,
      }),
    ).toEqual(PALETTE_ICON_TOKENS.teal.light);

    expect(
      resolveAppIconColors({
        resolvedTheme: 'dark',
        paletteId: 'teal',
        customAccentHex: null,
      }),
    ).toEqual(PALETTE_ICON_TOKENS.teal.dark);

    expect(
      resolveAppIconColors({
        resolvedTheme: 'amoled',
        paletteId: 'teal',
        customAccentHex: null,
      }),
    ).toEqual({
      ...PALETTE_ICON_TOKENS.teal.dark,
      surface: '#000000',
    });

    const derivedLight = deriveAccentTokens('#1E88E5', 'light');
    expect(
      resolveAppIconColors({
        resolvedTheme: 'light',
        paletteId: 'rose',
        customAccentHex: '#1E88E5',
      }),
    ).toEqual({
      surface: PALETTE_ICON_TOKENS.rose.light.surface,
      primary: derivedLight['--md-sys-color-primary'],
      primaryContainer: derivedLight['--md-sys-color-primary-container'],
      onPrimaryContainer: derivedLight['--md-sys-color-on-primary-container'],
    });

    const derivedAmoled = deriveAccentTokens('#1E88E5', 'amoled');
    expect(
      resolveAppIconColors({
        resolvedTheme: 'amoled',
        paletteId: 'violet',
        customAccentHex: '#1E88E5',
      }),
    ).toEqual({
      surface: '#000000',
      primary: derivedAmoled['--md-sys-color-primary'],
      primaryContainer: derivedAmoled['--md-sys-color-primary-container'],
      onPrimaryContainer: derivedAmoled['--md-sys-color-on-primary-container'],
    });
  });
});

describe('infrastructure/appIcon canonical template & SVG renderer', () => {
  it('keeps clock-icon-template.svg strictly monochrome with semantic roles and exact geometry', () => {
    const templateSvg = readFileSync(
      resolve(REPO_ROOT, 'src/infrastructure/theme/clock-icon-template.svg'),
      'utf-8',
    );

    expect(templateSvg).toContain('viewBox="0 0 24 24"');
    expect(templateSvg).toContain('fill="currentColor"');
    expect(templateSvg).toContain('data-role="container"');
    expect(templateSvg).toContain('data-role="primary"');
    expect(templateSvg).toContain('data-role="on-container"');
    expect(templateSvg).toContain('fill-opacity="0.22"');
    expect(templateSvg).toContain('fill-opacity="0.82"');
    expect(templateSvg).not.toMatch(/#[0-9a-fA-F]{3,6}/);

    const pathMatches = templateSvg.match(/<path\b/g) ?? [];
    const rectMatches = templateSvg.match(/<rect\b/g) ?? [];
    expect(pathMatches).toHaveLength(3);
    expect(rectMatches).toHaveLength(2);
  });

  it('recolors all 3 layers to opaque theme colors and supports maskable / apple-touch-icon framing', () => {
    const colors = PALETTE_ICON_TOKENS.emerald.dark;
    const anySvg = renderThemedClockIconSvg(colors);

    expect(anySvg).not.toContain('currentColor');
    expect(anySvg).not.toContain('fill-opacity');
    expect(anySvg).toContain(`fill="${colors.primaryContainer}"`);
    expect(anySvg).toContain(`fill="${colors.primary}"`);
    expect(anySvg).toContain(`fill="${colors.onPrimaryContainer}"`);
    expect(anySvg).not.toContain('<rect width="24" height="24"');
    expect(anySvg).not.toContain('<g transform=');

    const appleSvg = renderThemedClockIconSvg(colors, {
      size: 180,
      background: colors.surface,
      safeZoneScale: 0.78,
    });
    expect(appleSvg).toContain('width="180" height="180"');
    expect(appleSvg).toContain(`<rect width="24" height="24" fill="${colors.surface}" />`);
    expect(appleSvg).toContain(
      '<g transform="translate(12 12) scale(0.78) translate(-12 -12)">',
    );
    expect(appleSvg).not.toContain('currentColor');
    expect(appleSvg).not.toContain('fill-opacity');

    const dataUrl = buildSvgDataUrl(anySvg);
    expect(dataUrl.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(
      decodeURIComponent(dataUrl.slice('data:image/svg+xml;charset=utf-8,'.length)),
    ).toBe(anySvg);
  });
});

describe('infrastructure/DomThemeApplier dynamic icons & theme-color', () => {
  it('updates theme-color, SVG favicon, and async PNG apple-touch-icon without touching manifest', () => {
    const fake = createFakeDom();
    const applier = new DomThemeApplier({
      doc: fake.doc,
      createImage: fake.createImage,
      appleTouchDebounceMs: 0,
    });

    applier.apply(makeState({ resolvedTheme: 'dark', paletteId: 'ocean' }));

    expect(fake.root.dataset['theme']).toBe('dark');
    expect(fake.root.dataset['palette']).toBe('ocean');
    expect(fake.getHeadElement('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      PALETTE_ICON_TOKENS.ocean.dark.surface,
    );

    const iconHref = fake.getHeadElement('link[rel="icon"]')?.getAttribute('href') ?? '';
    expect(iconHref.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    const decodedFavicon = decodeURIComponent(
      iconHref.slice('data:image/svg+xml;charset=utf-8,'.length),
    );
    expect(decodedFavicon).toContain(PALETTE_ICON_TOKENS.ocean.dark.primary);
    expect(decodedFavicon).toContain(
      PALETTE_ICON_TOKENS.ocean.dark.primaryContainer,
    );
    expect(decodedFavicon).toContain(
      PALETTE_ICON_TOKENS.ocean.dark.onPrimaryContainer,
    );

    // Before Image.onload fires, apple-touch-icon still points to static fallback
    expect(
      fake.getHeadElement('link[rel="apple-touch-icon"]')?.getAttribute('href'),
    ).toBe('./icon-192-maskable.png');
    expect(fake.images).toHaveLength(1);

    const firstImg = fake.images[0];
    expect(firstImg?.src.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(
      true,
    );
    const decodedAppleSvg = decodeURIComponent(
      (firstImg?.src ?? '').slice('data:image/svg+xml;charset=utf-8,'.length),
    );
    expect(decodedAppleSvg).toContain('width="180" height="180"');
    expect(decodedAppleSvg).toContain(
      `<rect width="24" height="24" fill="${PALETTE_ICON_TOKENS.ocean.dark.surface}" />`,
    );

    firstImg?.onload?.();
    expect(fake.canvases).toHaveLength(1);
    expect(fake.canvases[0]?.width).toBe(180);
    expect(fake.canvases[0]?.height).toBe(180);
    expect(fake.canvases[0]?.drawCalls).toHaveLength(1);
    expect(
      fake.getHeadElement('link[rel="apple-touch-icon"]')?.getAttribute('href'),
    ).toBe(fake.canvases[0]?.dataUrl);

    // Manifest link is never touched
    expect(
      fake.getHeadElement('link[rel="manifest"]')?.getAttribute('href'),
    ).toBe('./manifest.webmanifest');

    // Re-applying with identical color signature skips redundant icon generation
    applier.apply(
      makeState({
        resolvedTheme: 'dark',
        paletteId: 'ocean',
        animationsEnabled: false,
        locale: 'ru',
      }),
    );
    expect(fake.images).toHaveLength(1);
  });

  it('ignores stale Image.onload callbacks across rapid consecutive theme/palette changes', () => {
    const fake = createFakeDom();
    const applier = new DomThemeApplier({
      doc: fake.doc,
      createImage: fake.createImage,
      appleTouchDebounceMs: 0,
    });

    applier.apply(makeState({ resolvedTheme: 'light', paletteId: 'indigo' }));
    applier.apply(makeState({ resolvedTheme: 'amoled', paletteId: 'coral' }));
    applier.apply(
      makeState({
        resolvedTheme: 'amoled',
        paletteId: 'coral',
        customAccentHex: '#00C853',
      }),
    );

    expect(fake.images).toHaveLength(3);
    expect(
      fake.getHeadElement('meta[name="theme-color"]')?.getAttribute('content'),
    ).toBe('#000000');

    // Fire latest onload first
    fake.images[2]?.onload?.();
    const latestAppleHref =
      fake.getHeadElement('link[rel="apple-touch-icon"]')?.getAttribute('href') ??
      '';
    expect(latestAppleHref.startsWith('data:image/png;base64,')).toBe(true);

    // Firing stale onload callbacks must NOT overwrite the newer apple-touch-icon
    fake.images[0]?.onload?.();
    fake.images[1]?.onload?.();
    expect(
      fake.getHeadElement('link[rel="apple-touch-icon"]')?.getAttribute('href'),
    ).toBe(latestAppleHref);
    expect(fake.canvases).toHaveLength(1);
  });

  it('creates missing head meta/link elements and handles unavailable 2d canvas safely', () => {
    const fake = createFakeDom({ preseedHead: false, canvas2dAvailable: false });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const applier = new DomThemeApplier({
        doc: fake.doc,
        createImage: fake.createImage,
        appleTouchDebounceMs: 0,
      });

      applier.apply(makeState({ resolvedTheme: 'amoled', paletteId: 'slate' }));

      expect(
        fake.getHeadElement('meta[name="theme-color"]')?.getAttribute('content'),
      ).toBe('#000000');
      expect(
        fake.getHeadElement('link[rel="icon"]')?.getAttribute('href'),
      ).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);

      // Should not throw when 2d context is null
      fake.images[0]?.onload?.();
      expect(fake.getHeadElement('link[rel="apple-touch-icon"]')).toBeNull();
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('debounces apple-touch-icon rasterization during rapid custom color changes while updating favicon immediately', () => {
    vi.useFakeTimers();
    try {
      const fake = createFakeDom();
      const applier = new DomThemeApplier({
        doc: fake.doc,
        createImage: fake.createImage,
      });

      const dragHexes = ['#FF0000', '#FF5500', '#FFAA00', '#00CC88'];
      for (const hex of dragHexes) {
        applier.apply(
          makeState({
            resolvedTheme: 'dark',
            paletteId: 'indigo',
            customAccentHex: hex,
          }),
        );
      }

      // Favicon updates synchronously, but apple-touch-icon waits for debounce
      expect(fake.images).toHaveLength(0);
      expect(
        fake.getHeadElement('link[rel="icon"]')?.getAttribute('href'),
      ).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);

      vi.advanceTimersByTime(119);
      expect(fake.images).toHaveLength(0);

      // At 120ms, only a single rasterization runs for the latest color
      vi.advanceTimersByTime(1);
      expect(fake.images).toHaveLength(1);
      fake.images[0]?.onload?.();
      expect(fake.canvases).toHaveLength(1);
      expect(
        fake.getHeadElement('link[rel="apple-touch-icon"]')?.getAttribute('href'),
      ).toBe(fake.canvases[0]?.dataUrl);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('PWA static icon assets, manifest.webmanifest, and index.html anti-FOUC', () => {
  it('ships valid manifest.webmanifest with 4 separate PNG icons, no monochrome purpose, and preserved description', () => {
    const raw = readFileSync(
      resolve(REPO_ROOT, 'public/manifest.webmanifest'),
      'utf-8',
    );
    const manifest = JSON.parse(raw) as {
      description: string;
      icons: ReadonlyArray<{
        src: string;
        sizes: string;
        type: string;
        purpose: string;
      }>;
    };

    expect(manifest.description).toBe(
      'Fast, distraction-free Material Design 3 clock website with zero backend.',
    );
    expect(manifest.icons).toEqual([
      {
        src: './icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: './icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: './icon-192-maskable.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: './icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ]);

    for (const icon of manifest.icons) {
      expect(icon.purpose).not.toContain('monochrome');
    }
  });

  it('ships valid 192x192 and 512x512 PNG files and Indigo Light favicon.svg in public/', () => {
    const pngSpecs: ReadonlyArray<{ readonly file: string; readonly size: number }> = [
      { file: 'public/icon-192.png', size: 192 },
      { file: 'public/icon-512.png', size: 512 },
      { file: 'public/icon-192-maskable.png', size: 192 },
      { file: 'public/icon-512-maskable.png', size: 512 },
    ];

    for (const spec of pngSpecs) {
      const buf = readFileSync(resolve(REPO_ROOT, spec.file));
      expect(buf.length).toBeGreaterThan(24);
      expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
      expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
      expect(buf.readUInt32BE(16)).toBe(spec.size);
      expect(buf.readUInt32BE(20)).toBe(spec.size);
    }

    const faviconSvg = readFileSync(
      resolve(REPO_ROOT, 'public/favicon.svg'),
      'utf-8',
    );
    expect(faviconSvg).toContain(PALETTE_ICON_TOKENS.indigo.light.primary);
    expect(faviconSvg).toContain(
      PALETTE_ICON_TOKENS.indigo.light.primaryContainer,
    );
    expect(faviconSvg).toContain(
      PALETTE_ICON_TOKENS.indigo.light.onPrimaryContainer,
    );
    expect(faviconSvg).not.toContain('currentColor');
    expect(faviconSvg).not.toContain('fill-opacity');
  });

  it('keeps index.html manifest static and syncs all 12 palettes, theme-color, and favicon before first paint', () => {
    const html = readFileSync(resolve(REPO_ROOT, 'index.html'), 'utf-8');

    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
    expect(html).toContain('<meta name="theme-color" content="#F9F9FF" />');
    expect(html).toContain(
      '<link rel="apple-touch-icon" href="./icon-192-maskable.png" />',
    );
    expect(html).not.toContain('createObjectURL');
    expect(html).not.toContain('new Blob');

    for (const paletteId of PALETTE_IDS as readonly PaletteId[]) {
      expect(html).toContain(`${paletteId}: {`);
      expect(html).toContain(PALETTE_ICON_TOKENS[paletteId].light.surface);
      expect(html).toContain(PALETTE_ICON_TOKENS[paletteId].dark.surface);
    }

    expect(html).toContain('meta[name="theme-color"]');
    expect(html).toContain('link[rel="icon"]');
    expect(html).toContain('data:image/svg+xml;charset=utf-8,');
    expect(html).toContain('--md-sys-color-primary-container');
    expect(html).toContain('--md-sys-color-on-primary-container');
  });
});
