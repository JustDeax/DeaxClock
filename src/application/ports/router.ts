import type { TabId } from '../../domain';

export interface NavigationLocationPort {
  getCurrentTab(): TabId | null;
  setTab(tab: TabId): void;
  subscribe(listener: (tab: TabId) => void): () => void;
}
