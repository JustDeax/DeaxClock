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
    description: 'Local time and global cities grid',
    icon: <GlobeIcon size={20} />,
  },
  {
    id: 'timer',
    label: 'Timer',
    description: 'Countdown barrels and saved presets',
    icon: <HourglassIcon size={20} />,
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    description: 'Structured work and break focus cycles',
    icon: <PomodoroIcon size={20} />,
  },
  {
    id: 'stopwatch',
    label: 'Stopwatch',
    description: 'Millisecond precision timer with lap splits',
    icon: <StopwatchIcon size={20} />,
  },
  {
    id: 'alarm',
    label: 'Alarm',
    description: 'One-time and recurring daily alarms',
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
      subtitle="Default tab opened when launching Deax Clock without a URL hash"
      size="sm"
      footer={
        <Button variant="tonal" size="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div role="radiogroup" aria-label="Start page" className="flex flex-col gap-2.5">
        {START_PAGE_OPTIONS.map((option) => {
          const selected = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                onSelect(option.id);
                onClose();
              }}
              className="md-state-layer flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors cursor-pointer"
              style={{
                backgroundColor: selected
                  ? 'var(--md-sys-color-primary-container)'
                  : 'var(--md-sys-color-surface-container)',
                color: selected
                  ? 'var(--md-sys-color-on-primary-container)'
                  : 'var(--md-sys-color-on-surface)',
                border: selected
                  ? '2px solid var(--md-sys-color-primary)'
                  : '1px solid var(--md-sys-color-outline-variant)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex shrink-0">{option.icon}</span>
                <div className="min-w-0">
                  <div className="md-title-medium">{option.label}</div>
                  <div
                    className="md-body-small truncate"
                    style={{
                      color: selected
                        ? 'var(--md-sys-color-on-primary-container)'
                        : 'var(--md-sys-color-on-surface-variant)',
                      opacity: selected ? 0.85 : 1,
                    }}
                  >
                    {option.description}
                  </div>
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
