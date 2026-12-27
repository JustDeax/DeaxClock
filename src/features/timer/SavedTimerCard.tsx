import { useState, type KeyboardEvent } from 'react';
import { formatDurationHms, type SavedTimer } from '../../application';
import {
  Button,
  Card,
  EditIcon,
  IconButton,
  PlayIcon,
  TrashIcon,
} from '../../ui';

export interface SavedTimerCardProps {
  readonly timer: SavedTimer;
  readonly isActive: boolean;
  readonly onStart: (id: string) => void;
  readonly onRename: (id: string, nextName: string) => void;
  readonly onDelete: (id: string) => void;
}

export function SavedTimerCard({
  timer,
  isActive,
  onStart,
  onRename,
  onDelete,
}: SavedTimerCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(timer.name);

  const beginEdit = (): void => {
    setDraftName(timer.name);
    setEditing(true);
  };

  const commitEdit = (): void => {
    const trimmed = draftName.trim();
    if (trimmed.length > 0 && trimmed !== timer.name) {
      onRename(timer.id, trimmed);
    }
    setEditing(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitEdit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setDraftName(timer.name);
      setEditing(false);
    }
  };

  return (
    <Card
      variant={isActive ? 'elevated' : 'filled'}
      padding="md"
      interactive
      className="flex flex-col justify-between gap-5"
      style={
        isActive
          ? { borderColor: 'var(--md-sys-color-primary)' }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-2">
        {editing ? (
          <input
            type="text"
            value={draftName}
            autoFocus
            maxLength={48}
            aria-label="Edit saved timer name"
            onChange={(event) => {
              setDraftName(event.target.value);
            }}
            onBlur={commitEdit}
            onKeyDown={handleKeyDown}
            className="md-text-input md-title-medium w-full px-3 py-1.5"
          />
        ) : (
          <button
            type="button"
            onClick={beginEdit}
            title="Click to rename"
            className="md-state-layer group inline-flex min-w-0 items-center gap-2 rounded-xl border-none bg-transparent px-1.5 py-1 text-left cursor-pointer"
            style={{ color: 'var(--md-sys-color-on-surface)' }}
          >
            <span className="md-title-large truncate">{timer.name}</span>
            <span
              className="inline-flex shrink-0 opacity-50 transition-opacity group-hover:opacity-100"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              <EditIcon size={15} />
            </span>
          </button>
        )}
      </div>

      <div className="md-display-small md-tabular-nums">
        {formatDurationHms(timer.durationMs)}
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button
          variant={isActive ? 'filled' : 'tonal'}
          size="md"
          leadingIcon={<PlayIcon size={16} />}
          onClick={() => {
            onStart(timer.id);
          }}
        >
          Start
        </Button>

        <IconButton
          icon={<TrashIcon size={18} />}
          label={`Delete ${timer.name}`}
          variant="standard"
          size="md"
          onClick={() => {
            onDelete(timer.id);
          }}
        />
      </div>
    </Card>
  );
}
