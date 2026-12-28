import type { ReactNode } from 'react';
import type { TabId } from '../../application';
import {
  AlarmIcon,
  Button,
  CheckIcon,
  GlobeIcon,
  HourglassIcon,
  ModalWindow,
  PomodoroIcon,
  StopwatchIcon,
} from '../../ui';

export interface StartPageWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly value: TabId;
  readonly onSelect: (tab: TabId) => void;
}

export interface StartPageOption {
  readonly id: TabId;
  readonly label: string;
  readonly description: string;
  readonly icon: ReactNode;
}

export const START_PAGE_OPTIONS: readonly StartPageOption[] = [
  {
    id: 'world-clock',
    label: 'World Clock',
    description: 'Local hero clock and global cities',
    icon: <GlobeIcon size={20} />,
  },
  {
    id: 'timer',
    label: 'Timer',
    description: 'Countdown ring and saved presets',
    icon: <HourglassIcon size={20} />,
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    description: 'Structured focus and break cycles',
    icon: <PomodoroIcon size={20} />,
  },
  {
    id: 'stopwatch',
    label: 'Stopwatch',
    description: 'Centisecond timer with split laps',
    icon: <StopwatchIcon size={20} />,
  },
  {
    id: 'alarm',
    label: 'Alarm',
    description: 'One-time and daily recurring alarms',
    icon: <AlarmIcon size={20} />,
  },
];

export function StartPageWindow({
  open,
  onClose,
  value,
  onSelect,
}: StartPageWindowProps) {
  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Start Page"
      subtitle="Default section opened on launch"
      size="sm"
      footer={
        <Button variant="surface" size="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div
        role="radiogroup"
        aria-label="Start page"
        className="flex flex-col gap-2.5"
      >
        {START_PAGE_OPTIONS.map((option) => {
          const selected = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              data-selected={selected ? 'true' : 'false'}
              onClick={() => {
                onSelect(option.id);
                onClose();
              }}
              className="md-setting-row md-setting-row--interactive"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: selected
                      ? 'var(--md-sys-color-primary)'
                      : 'var(--md-sys-color-surface-container)',
                    color: selected
                      ? 'var(--md-sys-color-on-primary)'
                      : 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  {option.icon}
                </span>
                <div className="md-setting-info">
                  <span className="md-setting-name">{option.label}</span>
                  <span className="md-setting-desc truncate">
                    {option.description}
                  </span>
                </div>
              </div>

              {selected && (
                <span className="inline-flex shrink-0">
                  <CheckIcon size={18} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </ModalWindow>
  );
}
