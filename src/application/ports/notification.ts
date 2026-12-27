import type { Result } from '../../domain';

export type NotificationPermissionState =
  | 'default'
  | 'granted'
  | 'denied'
  | 'unsupported';

export interface NotificationError {
  readonly code: 'NOTIFICATION_UNSUPPORTED' | 'NOTIFICATION_DENIED' | 'NOTIFICATION_FAILED';
  readonly message: string;
}

export interface NotificationPayload {
  readonly title: string;
  readonly body?: string;
  readonly tag?: string;
}

export interface NotificationPort {
  getPermission(): NotificationPermissionState;
  requestPermission(): Promise<NotificationPermissionState>;
  notify(payload: NotificationPayload): Result<void, NotificationError>;
}
