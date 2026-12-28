import { useEffect, useState } from 'react';
import type { AlarmItem, AlarmStatus } from '../../application';
import {
  Barrel,
  Button,
  ModalWindow,
  SegmentedButton,
} from '../../ui';

export interface AlarmEditorWindowProps {
  readonly open: boolean;
  readonly editingAlarm: AlarmItem | null;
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

const STATUS_OPTIONS: readonly {
  readonly value: AlarmStatus;
  readonly label: string;
}[] = [
  { value: 'off', label: 'Off' },
  { value: 'once', label: 'Once' },
  { value: 'always', label: 'Always' },
];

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
  onClose,
  onApply,
}: AlarmEditorWindowProps) {
  const [hours, setHours] = useState(7);
  const [minutes, setMinutes] = useState(30);
  const [label, setLabel] = useState('');
  const [status, setStatus] = useState<AlarmStatus>('once');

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

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={editingAlarm !== null ? 'Edit Alarm' : 'Add Alarm'}
      subtitle="Set time and recurrence mode"
      size="sm"
      footer={
        <>
          <Button variant="surface" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="filled" size="md" onClick={handleApply}>
            Apply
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
            label="Hours"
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
            label="Minutes"
            onChange={setMinutes}
          />
        </div>

        {/* Unified Alarm Status Mode (Off | Once | Always) */}
        <div className="flex flex-col gap-2">
          <span className="md-title-small">Repeat</span>
          <SegmentedButton
            ariaLabel="Alarm mode"
            options={STATUS_OPTIONS}
            value={status}
            onChange={setStatus}
            fullWidth
          />
        </div>

        {/* Optional Label */}
        <div className="flex flex-col gap-2">
          <label htmlFor="alarm-label-input" className="md-title-small">
            Label (optional)
          </label>
          <input
            id="alarm-label-input"
            type="text"
            value={label}
            maxLength={48}
            placeholder="e.g. Wake up, Standup..."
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
