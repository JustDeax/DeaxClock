import { useEffect, useMemo, useState } from 'react';
import {
  t,
  type AlarmItem,
  type AlarmStatus,
  type AppLocale,
} from '../../application';
import {
  Barrel,
  Button,
  ModalWindow,
  SegmentedButton,
} from '../../ui';

export interface AlarmEditorWindowProps {
  readonly open: boolean;
  readonly editingAlarm: AlarmItem | null;
  readonly locale: AppLocale;
  readonly onClose: () => void;
  readonly onApply: (input: {
    readonly id: string;
    readonly hours: number;
    readonly minutes: number;
    readonly label: string;
    readonly status: AlarmStatus;
    readonly isEdit: boolean;
  }) => void;
}

function generateAlarmId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `alarm-${crypto.randomUUID()}`;
  }
  return `alarm-${Math.random().toString(36).slice(2, 11)}`;
}

export function AlarmEditorWindow({
  open,
  editingAlarm,
  locale,
  onClose,
  onApply,
}: AlarmEditorWindowProps) {
  const [hours, setHours] = useState(7);
  const [minutes, setMinutes] = useState(30);
  const [label, setLabel] = useState('');
  const [status, setStatus] = useState<AlarmStatus>('once');

  const statusOptions = useMemo(
    (): readonly { readonly value: AlarmStatus; readonly label: string }[] => [
      { value: 'off', label: t(locale, 'alarm.status.off') },
      { value: 'once', label: t(locale, 'alarm.status.once') },
      { value: 'always', label: t(locale, 'alarm.status.always') },
    ],
    [locale],
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    if (editingAlarm !== null) {
      setHours(editingAlarm.hours);
      setMinutes(editingAlarm.minutes);
      setLabel(editingAlarm.label);
      setStatus(editingAlarm.status);
    } else {
      setHours(7);
      setMinutes(30);
      setLabel('');
      setStatus('once');
    }
  }, [open, editingAlarm]);

  const handleApply = (): void => {
    onApply({
      id: editingAlarm?.id ?? generateAlarmId(),
      hours,
      minutes,
      label: label.trim(),
      status,
      isEdit: editingAlarm !== null,
    });
    onClose();
  };

  const modalTitle =
    editingAlarm !== null
      ? t(locale, 'alarm.editorEditTitle')
      : t(locale, 'alarm.editorAddTitle');
  const hoursLabel = t(locale, 'common.hours');
  const minutesLabel = t(locale, 'common.minutes');

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={modalTitle}
      subtitle={t(locale, 'alarm.editorSubtitle')}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="sm"
      footer={
        <>
          <Button variant="surface" size="md" onClick={onClose}>
            {t(locale, 'common.cancel')}
          </Button>
          <Button variant="filled" size="md" onClick={handleApply}>
            {t(locale, 'common.apply')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        {/* 2 Big Barrels: Hours (0-23) : Minutes (0-59) */}
        <div className="md-barrel-tray flex items-center justify-center gap-3 p-4">
          <Barrel
            value={hours}
            min={0}
            max={23}
            active
            size="lg"
            label={hoursLabel}
            decreaseLabel={t(locale, 'common.decreaseUnit', {
              label: hoursLabel,
            })}
            increaseLabel={t(locale, 'common.increaseUnit', {
              label: hoursLabel,
            })}
            onChange={setHours}
          />
          <span className="md-time-sep pb-6" aria-hidden="true">
            :
          </span>
          <Barrel
            value={minutes}
            min={0}
            max={59}
            active
            size="lg"
            label={minutesLabel}
            decreaseLabel={t(locale, 'common.decreaseUnit', {
              label: minutesLabel,
            })}
            increaseLabel={t(locale, 'common.increaseUnit', {
              label: minutesLabel,
            })}
            onChange={setMinutes}
          />
        </div>

        {/* Unified Alarm Status Mode (Off | Once | Always) */}
        <div className="flex flex-col gap-2">
          <span className="md-title-small">{t(locale, 'alarm.repeatLabel')}</span>
          <SegmentedButton
            ariaLabel={t(locale, 'alarm.modeAria')}
            options={statusOptions}
            value={status}
            onChange={setStatus}
            fullWidth
          />
        </div>

        {/* Optional Label */}
        <div className="flex flex-col gap-2">
          <label htmlFor="alarm-label-input" className="md-title-small">
            {t(locale, 'alarm.labelOptional')}
          </label>
          <input
            id="alarm-label-input"
            type="text"
            value={label}
            maxLength={48}
            placeholder={t(locale, 'alarm.labelPlaceholder')}
            onChange={(event) => {
              setLabel(event.target.value);
            }}
            className="md-text-input md-body-large w-full px-4 py-3"
          />
        </div>
      </div>
    </ModalWindow>
  );
}
