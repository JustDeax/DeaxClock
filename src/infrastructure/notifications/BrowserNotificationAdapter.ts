import { err, ok, type Result } from '../../domain';
import type {
  NotificationError,
  NotificationPayload,
  NotificationPermissionState,
  NotificationPort,
} from '../../application';

export class BrowserNotificationAdapter implements NotificationPort {
  public getPermission(): NotificationPermissionState {
    if (
      typeof window === 'undefined' ||
      typeof window.Notification === 'undefined'
    ) {
      return 'unsupported';
    }
    return window.Notification.permission;
  }

  public async requestPermission(): Promise<NotificationPermissionState> {
    if (
      typeof window === 'undefined' ||
      typeof window.Notification === 'undefined'
    ) {
      return 'unsupported';
    }
    try {
      return await window.Notification.requestPermission();
    } catch (error: unknown) {
      console.warn('Notification permission request failed.', error);
      return this.getPermission();
    }
  }

  public notify(
    payload: NotificationPayload,
  ): Result<void, NotificationError> {
    const permission = this.getPermission();
    if (permission === 'unsupported') {
      return err({
        code: 'NOTIFICATION_UNSUPPORTED',
        message: 'Browser notifications are not supported.',
      });
    }
    if (permission !== 'granted') {
      return err({
        code: 'NOTIFICATION_DENIED',
        message: 'Notification permission has not been granted.',
      });
    }

    try {
      new window.Notification(payload.title, {
        body: payload.body,
        tag: payload.tag,
      });
      return ok(undefined);
    } catch (error: unknown) {
      return err({
        code: 'NOTIFICATION_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to display browser notification.',
      });
    }
  }
}
