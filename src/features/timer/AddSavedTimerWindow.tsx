import { useEffect, useState } from 'react';
import {
  durationPartsToMs,
  splitDurationMs,
  type DurationMs,
} from '../../application';
import { Barrel, Button, ModalWindow } from '../../ui';

export interface AddSavedTimerWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly initialDurationMs: DurationMs;
  readonly onSave: (input: {
    readonly id: string;
    readonly name: string;
    readonly durationMs: DurationMs;
  }) => void;
}

function generateTimerId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `timer-${crypto.randomUUID()}`;
  }
  return `timer-${Math.random().toString(36).slice(2, 11)}`;
}

export function AddSavedTimerWindow({
  open,
  onClose,
  initialDurationMs,
  onSave,
}: AddSavedTimerWindowProps) {
  const [name, setName] = useState('');
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!open) {
      return;
    }
    const parts = splitDurationMs(
      initialDurationMs > 0 ? initialDurationMs : 300_000,
    );
    setName('');
    setHours(parts.hours);
    setMinutes(parts.minutes);
    setSeconds(parts.seconds);
  }, [open, initialDurationMs]);

  const totalDurationMs = durationPartsToMs({ hours, minutes, seconds });
  const canSave = totalDurationMs > 0;

  const handleSave = (): void => {
    if (!canSave) {
      return;
    }
    onSave({
      id: generateTimerId(),
      name: name.trim() || 'Timer',
      durationMs: totalDurationMs,
    });
    onClose();
  };

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="New Saved Timer"
      subtitle="Create a reusable preset timer"
      size="sm"
      footer={
        <>
          <Button variant="surface" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="filled"
            size="md"
            disabled={!canSave}
            onClick={handleSave}
          >
            Save Timer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="saved-timer-name" className="md-title-small">
            Name
          </label>
          <input
            id="saved-timer-name"
            type="text"
            value={name}
            maxLength={48}
            placeholder="e.g. Tea, Workout, Stretch..."
            onChange={(event) => {
              setName(event.target.value);
            }}
            className="md-text-input md-body-large w-full px-4 py-3"
          />
        </div>

        <div className="md-barrel-tray flex items-center justify-center gap-1.5 p-4 sm:gap-2.5">
          <Barrel
            value={hours}
            min={0}
            max={99}
            active
            size="md"
            label="Hours"
            onChange={setHours}
          />
          <span className="md-time-sep pb-5" aria-hidden="true">
            :
          </span>
          <Barrel
            value={minutes}
            min={0}
            max={59}
            active
            size="md"
            label="Minutes"
            onChange={setMinutes}
          />
          <span className="md-time-sep pb-5" aria-hidden="true">
            :
          </span>
          <Barrel
            value={seconds}
            min={0}
            max={59}
            active
            size="md"
            label="Seconds"
            onChange={setSeconds}
          />
        </div>
      </div>
    </ModalWindow>
  );
}
