import { isTabId, type TabId } from '../../domain';
import type { NavigationLocationPort } from '../../application';

function parseTabFromHash(hash: string): TabId | null {
  const normalized = hash.replace(/^#\/?/, '').trim().toLowerCase();
  return isTabId(normalized) ? normalized : null;
}

export class HashNavigationAdapter implements NavigationLocationPort {
  public getCurrentTab(): TabId | null {
    if (typeof window === 'undefined') {
      return null;
    }
    return parseTabFromHash(window.location.hash);
  }

  public setTab(tab: TabId): void {
    if (typeof window === 'undefined') {
      return;
    }
    const targetHash = `#${tab}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }

  public subscribe(listener: (tab: TabId) => void): () => void {
    if (typeof window === 'undefined') {
      return () => undefined;
    }

    const handleHashChange = (): void => {
      const nextTab = parseTabFromHash(window.location.hash);
      if (nextTab !== null) {
        listener(nextTab);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }
}
