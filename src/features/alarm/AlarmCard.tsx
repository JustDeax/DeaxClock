import {
  formatAlarmTime,
  type AlarmCountdown,
  type AlarmItem,
  type AlarmStatus,
} from '../../application';
import {
  Button,
  Chip,
  DragHandle,
  EditIcon,
  IconButton,
  SegmentedButton,
  SnoozeIcon,
  TrashIcon,
  type ReorderHandleProps,
  type ReorderItemProps,
} from '../../ui';

export interface AlarmCardProps {
  readonly alarm: AlarmItem;
  readonly countdown: AlarmCountdown | null;
  readonly isRinging: boolean;
  readonly itemProps?: ReorderItemProps;
  readonly handleProps?: ReorderHandleProps;
  readonly onChangeStatus: (id: string, status: AlarmStatus) => void;
  readonly onEdit: (alarm: AlarmItem) => void;
  readonly onDelete: (id: string) => void;
  readonly onSnooze: () => void;
  readonly onDismiss: () => void;
}

const STATUS_OPTIONS: readonly {
  readonly value: AlarmStatus;
  readonly label: string;
}[] = [
  { value: 'off', label: 'Off' },
  { value: 'once', label: 'Once' },
  { value: 'always', label: 'Always' },
];

export function AlarmCard({
  alarm,
  countdown,
  isRinging,
  itemProps,
  handleProps,
  onChangeStatus,
  onEdit,
  onDelete,
  onSnooze,
  onDismiss,
}: AlarmCardProps) {
  const timeText = formatAlarmTime(alarm.hours, alarm.minutes);
  const isDisabled = alarm.status === 'off' && !isRinging;

  const cardClass = [
    'md-alarm-card',
    'md-reorder-item',
    isRinging ? 'md-alarm-card--ringing' : '',
    isDisabled ? 'md-alarm-card--disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article {...itemProps} className={cardClass}>
      {/* Time & Subtitle */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="md-alarm-time md-tabular-nums">{timeText}</span>

          {isRinging ? (
            <Chip variant="tertiary">Ringing</Chip>
          ) : countdown !== null ? (
            <Chip variant="primary">In {countdown.formatted}</Chip>
          ) : (
            <Chip>Off</Chip>
          )}
        </div>

        <p
          className="md-body-medium m-0 truncate"
          style={{
            color: isRinging
              ? 'var(--md-sys-color-on-primary-container)'
              : 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          {alarm.label.length > 0
            ? alarm.label
            : alarm.status === 'always'
              ? 'Repeats daily'
              : alarm.status === 'once'
                ? 'One-time alarm'
                : 'Disabled'}
        </p>
      </div>

      {/* Ringing Actions or Clean Status Switcher */}
      {isRinging ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="surface"
            size="md"
            leadingIcon={<SnoozeIcon size={18} />}
            onClick={onSnooze}
            className="flex-1"
          >
            Snooze 10m
          </Button>
          <Button
            variant="filled"
            size="md"
            onClick={onDismiss}
            className="flex-1"
          >
            Stop
          </Button>
        </div>
      ) : (
        <SegmentedButton
          ariaLabel={`Alarm status for ${timeText}`}
          options={STATUS_OPTIONS}
          value={alarm.status}
          onChange={(nextStatus) => {
            onChangeStatus(alarm.id, nextStatus);
          }}
          fullWidth
        />
      )}

      {/* Compact Bottom Drag Handle + Edit / Delete Controls */}
      <div
        className={`flex items-center gap-1 pt-0.5 ${
          handleProps !== undefined ? 'justify-between' : 'justify-end'
        }`}
      >
        {handleProps !== undefined && <DragHandle {...handleProps} />}

        <div className="flex items-center gap-1">
          <IconButton
            icon={<EditIcon size={18} />}
            label={`Edit alarm ${timeText}`}
            variant="standard"
            size="sm"
            onClick={() => {
              onEdit(alarm);
            }}
          />
          <IconButton
            icon={<TrashIcon size={18} />}
            label={`Delete alarm ${timeText}`}
            variant="standard"
            size="sm"
            onClick={() => {
              onDelete(alarm.id);
            }}
          />
        </div>
      </div>
    </article>
  );
}
