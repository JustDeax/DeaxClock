import type { ExternalStore } from '../stores/external-store';

export type InstallPlatform = 'ios' | 'android' | 'other';
export type InstallPromptOutcome = 'accepted' | 'dismissed' | 'manual';

export interface InstallPromptState {
  readonly isMobile: boolean;
  readonly isStandalone: boolean;
  readonly canPromptNatively: boolean;
  readonly platform: InstallPlatform;
}

export interface InstallPromptPort extends ExternalStore<InstallPromptState> {
  promptInstall(): Promise<InstallPromptOutcome>;
  dispose(): void;
}
