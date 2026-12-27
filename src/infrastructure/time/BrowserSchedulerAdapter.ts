import type { SchedulerPort } from '../../application';

export class BrowserSchedulerAdapter implements SchedulerPort {
  public every(intervalMs: number, callback: () => void): () => void {
    if (typeof window === 'undefined') {
      return () => undefined;
    }
    const safeInterval = Math.max(16, Math.trunc(intervalMs));
    const timerId = window.setInterval(callback, safeInterval);
    return () => {
      window.clearInterval(timerId);
    };
  }

  public onPageVisible(callback: () => void): () => void {
    if (typeof document === 'undefined') {
      return () => undefined;
    }
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        callback();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }
}
