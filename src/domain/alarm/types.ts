export type AlarmStatus = 'off' | 'once' | 'always';

export interface AlarmItem {
  readonly id: string;
  readonly hours: number;
  readonly minutes: number;
  readonly label: string;
  readonly status: AlarmStatus;
}
