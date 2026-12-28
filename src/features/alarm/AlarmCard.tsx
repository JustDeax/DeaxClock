import { useMemo } from 'react';
import {
  formatAlarmTime,
  t,
  type AlarmCountdown,
  type AlarmItem,
  type AlarmStatus,
  type AppLocale,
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
  readonly locale: AppLocale;
  readonly itemProps?: ReorderItemProps;
  readonly handleProps?: ReorderHandleProps;
  readonly onChangeStatus: (id: string, status: AlarmStatus) => void;
  readonly onEdit: (alarm: AlarmItem) => void;
  readonly onDelete: (id: string) => void;
  readonly onSnooze: () => void;
  readonly onDismiss: () => void;
}

export function AlarmCard({
  alarm,
  countdown,
  isRinging,
  locale,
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

  const statusOptions = useMemo(
    (): readonly { readonly value: AlarmStatus; readonly label: string }[] => [
      { value: 'off', label: t(locale, 'alarm.status.off') },
      { value: 'once', label: t(locale, 'alarm.status.once') },
      { value: 'always', label: t(locale, 'alarm.status.always') },
    ],
    [locale],
  );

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
            <Chip variant="tertiary">{t(locale, 'alarm.ringingBadge')}</Chip>
          ) : countdown !== null ? (
            <Chip variant="primary">
              {t(locale, 'alarm.inCountdown', { time: countdown.formatted })}
            </Chip>
          ) : (
            <Chip>{t(locale, 'alarm.status.off')}</Chip>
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
              ? t(locale, 'alarm.repeatsDaily')
              : alarm.status === 'once'
                ? t(locale, 'alarm.oneTime')
                : t(locale, 'alarm.disabled')}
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
            {t(locale, 'alarm.snoozeShort')}
          </Button>
          <Button
            variant="filled"
            size="md"
            onClick={onDismiss}
            className="flex-1"
          >
            {t(locale, 'common.stop')}
          </Button>
        </div>
      ) : (
        <SegmentedButton
          ariaLabel={t(locale, 'alarm.statusAria', { time: timeText })}
          options={statusOptions}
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
            label={t(locale, 'alarm.editAria', { time: timeText })}
            variant="standard"
            size="sm"
            onClick={() => {
              onEdit(alarm);
            }}
          />
          <IconButton
            icon={<TrashIcon size={18} />}
            label={t(locale, 'alarm.deleteAria', { time: timeText })}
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
