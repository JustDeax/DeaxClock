import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserInstallPromptAdapter } from '../pwa/BrowserInstallPromptAdapter';

describe('infrastructure/BrowserInstallPromptAdapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns safe default state and manual outcome when window is unavailable', async () => {
    const adapter = new BrowserInstallPromptAdapter();
    const state = adapter.getSnapshot();

    expect(state.canPromptNatively).toBe(false);
    expect(state.isStandalone).toBe(false);
    expect(['ios', 'android', 'other']).toContain(state.platform);
    expect(await adapter.promptInstall()).toBe('manual');

    adapter.dispose();
  });

  it('captures beforeinstallprompt, prompts natively, and updates state on accept or appinstalled', async () => {
    const listeners = new Map<string, Set<(event: Event) => void>>();

    const fakeWindow = {
      addEventListener(type: string, fn: (event: Event) => void) {
        const set = listeners.get(type) ?? new Set();
        set.add(fn);
        listeners.set(type, set);
      },
      removeEventListener(type: string, fn: (event: Event) => void) {
        listeners.get(type)?.delete(fn);
      },
      matchMedia(query: string) {
        return {
          matches: query === '(max-width: 780px)',
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        };
      },
    };

    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
    });

    const adapter = new BrowserInstallPromptAdapter();
    expect(adapter.getSnapshot().isMobile).toBe(true);
    expect(adapter.getSnapshot().platform).toBe('android');
    expect(adapter.getSnapshot().canPromptNatively).toBe(false);

    let notifications = 0;
    const unsubscribe = adapter.subscribe(() => {
      notifications += 1;
    });

    let prevented = false;
    let promptCalled = false;
    const fakeEvent = {
      preventDefault() {
        prevented = true;
      },
      async prompt() {
        promptCalled = true;
      },
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    };

    for (const handler of listeners.get('beforeinstallprompt') ?? []) {
      handler(fakeEvent as unknown as Event);
    }

    expect(prevented).toBe(true);
    expect(adapter.getSnapshot().canPromptNatively).toBe(true);
    expect(notifications).toBe(1);

    const outcome = await adapter.promptInstall();
    expect(promptCalled).toBe(true);
    expect(outcome).toBe('accepted');
    expect(adapter.getSnapshot().canPromptNatively).toBe(false);
    expect(adapter.getSnapshot().isStandalone).toBe(true);

    unsubscribe();
    adapter.dispose();
    expect(listeners.get('beforeinstallprompt')?.size ?? 0).toBe(0);
    expect(listeners.get('appinstalled')?.size ?? 0).toBe(0);
  });
});
