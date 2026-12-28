import type { AppLocale, PaletteId, ResolvedTheme } from '../../domain';

export interface ThemeSurfaceState {
  readonly resolvedTheme: ResolvedTheme;
  readonly paletteId: PaletteId;
  readonly customAccentHex: string | null;
  readonly animationsEnabled: boolean;
  readonly locale: AppLocale;
}

export interface ThemeSurfacePort {
  apply(state: ThemeSurfaceState): void;
  getSystemPrefersDark(): boolean;
  getSystemLocale(): AppLocale;
  subscribeSystemPrefersDark(listener: (prefersDark: boolean) => void): () => void;
}
