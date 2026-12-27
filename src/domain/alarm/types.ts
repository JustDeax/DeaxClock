import type { TimestampMs } from '../shared';

export const ALARM_STATUSES = ['off', 'once', 'always'] as const;
export type AlarmStatus = (typeof ALARM_STATUSES)[number];

export interface AlarmItem {
  readonly id: string;
  readonly hours: number;
  readonly minutes: number;
  readonly label: string;
  readonly status: AlarmStatus;
  readonly nextTriggerAtMs: TimestampMs | null;
  readonly lastTriggeredAtMs: TimestampMs | null;
}
