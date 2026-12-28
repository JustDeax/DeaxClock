import { useEffect, useState } from 'react';
import {
  durationPartsToMs,
  splitDurationMs,
  t,
  type AppLocale,
  type DurationMs,
} from '../../application';
import { Barrel, Button, ModalWindow } from '../../ui';

export interface AddSavedTimerWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly initialDurationMs: DurationMs;
  readonly locale: AppLocale;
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
  locale,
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
      name: name.trim() || t(locale, 'timer.defaultName'),
      durationMs: totalDurationMs,
    });
    onClose();
  };

  const modalTitle = t(locale, 'timer.newModalTitle');
  const hoursLabel = t(locale, 'common.hours');
  const minutesLabel = t(locale, 'common.minutes');
  const secondsLabel = t(locale, 'common.seconds');

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={modalTitle}
      subtitle={t(locale, 'timer.newModalSubtitle')}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="sm"
      footer={
        <>
          <Button variant="surface" size="md" onClick={onClose}>
            {t(locale, 'common.cancel')}
          </Button>
          <Button
            variant="filled"
            size="md"
            disabled={!canSave}
            onClick={handleSave}
          >
            {t(locale, 'timer.saveTimer')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="saved-timer-name" className="md-title-small">
            {t(locale, 'timer.nameLabel')}
          </label>
          <input
            id="saved-timer-name"
            type="text"
            value={name}
            maxLength={48}
            placeholder={t(locale, 'timer.namePlaceholder')}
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
            label={hoursLabel}
            decreaseLabel={t(locale, 'common.decreaseUnit', {
              label: hoursLabel,
            })}
            increaseLabel={t(locale, 'common.increaseUnit', {
              label: hoursLabel,
            })}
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
            label={minutesLabel}
            decreaseLabel={t(locale, 'common.decreaseUnit', {
              label: minutesLabel,
            })}
            increaseLabel={t(locale, 'common.increaseUnit', {
              label: minutesLabel,
            })}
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
            label={secondsLabel}
            decreaseLabel={t(locale, 'common.decreaseUnit', {
              label: secondsLabel,
            })}
            increaseLabel={t(locale, 'common.increaseUnit', {
              label: secondsLabel,
            })}
            onChange={setSeconds}
          />
        </div>
      </div>
    </ModalWindow>
  );
}
