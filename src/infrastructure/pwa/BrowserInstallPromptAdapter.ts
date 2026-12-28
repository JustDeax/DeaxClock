import type {
  InstallPlatform,
  InstallPromptOutcome,
  InstallPromptPort,
  InstallPromptState,
  StoreListener,
} from '../../application';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

const STANDALONE_QUERY = '(display-mode: standalone)';
const FULLSCREEN_QUERY = '(display-mode: fullscreen)';
const MOBILE_VIEWPORT_QUERY = '(max-width: 780px)';
const COARSE_POINTER_QUERY = '(pointer: coarse)';

function isBeforeInstallPromptEvent(
  event: Event,
): event is BeforeInstallPromptEvent {
  if (!('prompt' in event) || !('userChoice' in event)) {
    return false;
  }
  const candidate = event as Partial<BeforeInstallPromptEvent>;
  return typeof candidate.prompt === 'function';
}

function detectPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') {
    return 'other';
  }
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return 'ios';
  }
  if (
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1
  ) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'other';
}

function safeMatchMedia(query: string): MediaQueryList | null {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return null;
  }
  try {
    return window.matchMedia(query);
  } catch (error: unknown) {
    console.warn(`Media query "${query}" check failed:`, error);
    return null;
  }
}

function detectStandalone(): boolean {
  const standaloneMedia = safeMatchMedia(STANDALONE_QUERY);
  if (standaloneMedia?.matches === true) {
    return true;
  }
  const fullscreenMedia = safeMatchMedia(FULLSCREEN_QUERY);
  if (fullscreenMedia?.matches === true) {
    return true;
  }
  if (typeof navigator !== 'undefined') {
    const nav: NavigatorWithStandalone = navigator;
    if (nav.standalone === true) {
      return true;
    }
  }
  return false;
}

function detectMobile(platform: InstallPlatform): boolean {
  if (platform === 'ios' || platform === 'android') {
    return true;
  }
  if (
    typeof navigator !== 'undefined' &&
    /Mobi|Mobile/i.test(navigator.userAgent)
  ) {
    return true;
  }
  if (safeMatchMedia(COARSE_POINTER_QUERY)?.matches === true) {
    return true;
  }
  return safeMatchMedia(MOBILE_VIEWPORT_QUERY)?.matches === true;
}

function statesEqual(a: InstallPromptState, b: InstallPromptState): boolean {
  return (
    a.isMobile === b.isMobile &&
    a.isStandalone === b.isStandalone &&
    a.canPromptNatively === b.canPromptNatively &&
    a.platform === b.platform
  );
}

export class BrowserInstallPromptAdapter implements InstallPromptPort {
  private readonly listeners = new Set<StoreListener>();
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private installedViaEvent = false;
  private state: InstallPromptState;
  private readonly cleanups: Array<() => void> = [];

  public constructor() {
    this.state = this.computeState();
    this.attachBrowserListeners();
  }

  public readonly subscribe = (listener: StoreListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public readonly getSnapshot = (): InstallPromptState => this.state;

  public async promptInstall(): Promise<InstallPromptOutcome> {
    const promptEvent = this.deferredPrompt;
    if (promptEvent === null) {
      return 'manual';
    }

    this.deferredPrompt = null;
    this.syncState();

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        this.installedViaEvent = true;
        this.syncState();
        return 'accepted';
      }
      return 'dismissed';
    } catch (error: unknown) {
      console.warn('Browser install prompt failed:', error);
      return 'manual';
    }
  }

  public dispose(): void {
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.cleanups.length = 0;
    this.listeners.clear();
    this.deferredPrompt = null;
  }

  private computeState(): InstallPromptState {
    const platform = detectPlatform();
    const isStandalone = this.installedViaEvent || detectStandalone();
    return {
      isMobile: detectMobile(platform),
      isStandalone,
      canPromptNatively: !isStandalone && this.deferredPrompt !== null,
      platform,
    };
  }

  private syncState(): void {
    const next = this.computeState();
    if (statesEqual(this.state, next)) {
      return;
    }
    this.state = next;
    for (const listener of this.listeners) {
      listener();
    }
  }

  private attachBrowserListeners(): void {
    if (typeof window === 'undefined') {
      return;
    }

    const handleBeforeInstallPrompt = (event: Event): void => {
      if (!isBeforeInstallPromptEvent(event)) {
        return;
      }
      event.preventDefault();
      this.deferredPrompt = event;
      this.syncState();
    };

    const handleAppInstalled = (): void => {
      this.installedViaEvent = true;
      this.deferredPrompt = null;
      this.syncState();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    this.cleanups.push(() => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    });

    const watchedQueries = [
      STANDALONE_QUERY,
      MOBILE_VIEWPORT_QUERY,
      COARSE_POINTER_QUERY,
    ];
    for (const query of watchedQueries) {
      const mql = safeMatchMedia(query);
      if (mql !== null && typeof mql.addEventListener === 'function') {
        const handleMediaChange = (): void => {
          this.syncState();
        };
        mql.addEventListener('change', handleMediaChange);
        this.cleanups.push(() => {
          mql.removeEventListener('change', handleMediaChange);
        });
      }
    }
  }
}
