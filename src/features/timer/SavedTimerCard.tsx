import { useState, type KeyboardEvent } from 'react';
import { formatDurationHms, type SavedTimer } from '../../application';
import {
  Button,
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
    <article
      className="md-city-card flex flex-col justify-between gap-4"
      style={
        isActive
          ? {
              backgroundColor: 'var(--md-sys-color-primary-container)',
              color: 'var(--md-sys-color-on-primary-container)',
            }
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
            className="md-state-layer group inline-flex min-w-0 items-center gap-2 rounded-xl border-none bg-transparent px-1 py-0.5 text-left cursor-pointer"
            style={{ color: 'inherit' }}
          >
            <span className="md-title-medium truncate">{timer.name}</span>
            <span className="inline-flex shrink-0 opacity-45 transition-opacity group-hover:opacity-100">
              <EditIcon size={14} />
            </span>
          </button>
        )}

        <IconButton
          icon={<TrashIcon size={17} />}
          label={`Delete ${timer.name}`}
          variant="standard"
          size="sm"
          onClick={() => {
            onDelete(timer.id);
          }}
        />
      </div>

      <div className="flex items-end justify-between gap-3">
        <span
          className="md-city-time md-tabular-nums"
          style={{ color: 'inherit' }}
        >
          {formatDurationHms(timer.durationMs)}
        </span>

        <Button
          variant={isActive ? 'filled' : 'tonal'}
          size="sm"
          leadingIcon={<PlayIcon size={15} />}
          onClick={() => {
            onStart(timer.id);
          }}
        >
          Start
        </Button>
      </div>
    </article>
  );
}
