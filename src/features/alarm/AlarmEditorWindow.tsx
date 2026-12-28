import { useEffect, useState } from 'react';
import type { AlarmItem, AlarmStatus } from '../../application';
import {
  Barrel,
  Button,
  ModalWindow,
  SegmentedButton,
  Switch,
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

const REPEAT_OPTIONS: readonly {
  readonly value: 'once' | 'always';
  readonly label: string;
}[] = [
  { value: 'once', label: 'One time' },
  { value: 'always', label: 'Always (Daily)' },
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
  const [enabled, setEnabled] = useState(true);
  const [repeatMode, setRepeatMode] = useState<'once' | 'always'>('once');

  useEffect(() => {
    if (!open) {
      return;
    }
    if (editingAlarm !== null) {
      setHours(editingAlarm.hours);
      setMinutes(editingAlarm.minutes);
      setLabel(editingAlarm.label);
      setEnabled(editingAlarm.status !== 'off');
      setRepeatMode(editingAlarm.status === 'always' ? 'always' : 'once');
    } else {
      setHours(7);
      setMinutes(30);
      setLabel('');
      setEnabled(true);
      setRepeatMode('once');
    }
  }, [open, editingAlarm]);

  const handleApply = (): void => {
    const resolvedStatus: AlarmStatus = enabled ? repeatMode : 'off';
    onApply({
      id: editingAlarm?.id ?? generateAlarmId(),
      hours,
      minutes,
      label: label.trim(),
      status: resolvedStatus,
      isEdit: editingAlarm !== null,
    });
    onClose();
  };

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={editingAlarm !== null ? 'Edit Alarm' : 'Add Alarm'}
      subtitle="Set time and recurrence schedule"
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

        {/* Enable Alarm Switch */}
        <Switch
          checked={enabled}
          onCheckedChange={setEnabled}
          label="Enable alarm"
          description="Activate this alarm immediately after applying."
        />

        {enabled && (
          <div className="flex flex-col gap-2">
            <span className="md-title-small">Repeat schedule</span>
            <SegmentedButton
              ariaLabel="Alarm repeat schedule"
              options={REPEAT_OPTIONS}
              value={repeatMode}
              onChange={setRepeatMode}
              fullWidth
            />
          </div>
        )}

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
