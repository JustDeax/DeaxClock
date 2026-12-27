import type { PaletteId, ResolvedTheme } from '../../domain';

export interface ThemeSurfaceState {
  readonly resolvedTheme: ResolvedTheme;
  readonly paletteId: PaletteId;
  readonly customAccentHex: string | null;
  readonly animationsEnabled: boolean;
}

export interface ThemeSurfacePort {
  apply(state: ThemeSurfaceState): void;
  getSystemPrefersDark(): boolean;
  subscribeSystemPrefersDark(listener: (prefersDark: boolean) => void): () => void;
}
