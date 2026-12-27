import type { ThemeSurfacePort, ThemeSurfaceState } from '../../application';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export class DomThemeSurfaceAdapter implements ThemeSurfacePort {
  public apply(state: ThemeSurfaceState): void {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    root.dataset['theme'] = state.resolvedTheme;
    root.dataset['palette'] = state.paletteId;
    root.dataset['motion'] = state.animationsEnabled ? 'full' : 'reduced';
    root.style.colorScheme = state.resolvedTheme;
  }

  public getSystemPrefersDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(DARK_MEDIA_QUERY).matches;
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
