import { useEffect, useRef, useState } from 'react';
import {
  formatAlarmTime,
  type AlarmCountdown,
  type AlarmItem,
  type AlarmStatus,
} from '../../application';
import {
  Button,
  Card,
  Chip,
  EditIcon,
  IconButton,
  MoreVertIcon,
  SegmentedButton,
  SnoozeIcon,
  TrashIcon,
} from '../../ui';

export interface AlarmCardProps {
  readonly alarm: AlarmItem;
  readonly countdown: AlarmCountdown | null;
  readonly isRinging: boolean;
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
  onChangeStatus,
  onEdit,
  onDelete,
  onSnooze,
  onDismiss,
}: AlarmCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent): void => {
      const target = event.target;
      if (
        menuContainerRef.current !== null &&
        target instanceof Node &&
        !menuContainerRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const timeText = formatAlarmTime(alarm.hours, alarm.minutes);
  const isEnabled = alarm.status !== 'off';

  return (
    <Card
      variant={isRinging || isEnabled ? 'elevated' : 'filled'}
      padding="lg"
      interactive
      className="relative flex flex-col justify-between gap-5"
      style={
        isRinging
          ? { borderColor: 'var(--md-sys-color-primary)', borderWidth: '2px' }
          : undefined
      }
    >
      {/* Header Row: Time + Next-in + Three Dots Menu */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span
              className="md-display-medium md-tabular-nums"
              style={{
                color: isEnabled || isRinging
                  ? 'var(--md-sys-color-on-surface)'
                  : 'var(--md-sys-color-on-surface-variant)',
              }}
            >
              {timeText}
            </span>

            {isRinging ? (
              <Chip variant="primary">Ringing</Chip>
            ) : countdown !== null ? (
              <Chip variant="primary">Next in {countdown.formatted}</Chip>
            ) : (
              <Chip>Off</Chip>
            )}
          </div>

          {alarm.label.length > 0 && (
            <p
              className="md-body-medium m-0 mt-1.5 truncate"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              {alarm.label}
            </p>
          )}
        </div>

        {/* Three Dots Menu (Edit, Delete) */}
        <div ref={menuContainerRef} className="relative">
          <IconButton
            icon={<MoreVertIcon size={20} />}
            label={`Alarm options for ${timeText}`}
            variant="standard"
            size="sm"
            selected={menuOpen}
            onClick={() => {
              setMenuOpen((prev) => !prev);
            }}
          />

          {menuOpen && (
            <div
              role="menu"
              aria-label={`Actions for alarm ${timeText}`}
              className="md-menu-surface absolute right-0 top-10 z-20 flex min-w-[9.5rem] flex-col gap-1 p-1.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(alarm);
                }}
                className="md-state-layer flex w-full items-center gap-2.5 rounded-xl border-none bg-transparent px-3 py-2.5 text-left md-label-large cursor-pointer"
                style={{ color: 'var(--md-sys-color-on-surface)' }}
              >
                <EditIcon size={16} />
                <span>Edit</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(alarm.id);
                }}
                className="md-state-layer flex w-full items-center gap-2.5 rounded-xl border-none bg-transparent px-3 py-2.5 text-left md-label-large cursor-pointer"
                style={{ color: 'var(--md-sys-color-error)' }}
              >
                <TrashIcon size={16} />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Ringing Quick Actions or Status Segmented Switch */}
      {isRinging ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="tonal"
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
    </Card>
  );
}
