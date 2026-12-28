import { useState, type KeyboardEvent } from 'react';
import {
  formatDurationHms,
  t,
  type AppLocale,
  type SavedTimer,
} from '../../application';
import {
  Button,
  DragHandle,
  EditIcon,
  IconButton,
  PlayIcon,
  TrashIcon,
  type ReorderHandleProps,
  type ReorderItemProps,
} from '../../ui';

export interface SavedTimerCardProps {
  readonly timer: SavedTimer;
  readonly displayName: string;
  readonly locale: AppLocale;
  readonly isActive: boolean;
  readonly itemProps?: ReorderItemProps;
  readonly handleProps?: ReorderHandleProps;
  readonly onStart: (id: string) => void;
  readonly onRename: (id: string, nextName: string) => void;
  readonly onDelete: (id: string) => void;
}

export function SavedTimerCard({
  timer,
  displayName,
  locale,
  isActive,
  itemProps,
  handleProps,
  onStart,
  onRename,
  onDelete,
}: SavedTimerCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(displayName);

  const beginEdit = (): void => {
    setDraftName(displayName);
    setEditing(true);
  };

  const commitEdit = (): void => {
    const trimmed = draftName.trim();
    if (trimmed.length > 0 && trimmed !== displayName) {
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
      setDraftName(displayName);
      setEditing(false);
    }
  };

  return (
    <article
      {...itemProps}
      draggable={editing ? false : itemProps?.draggable}
      className="md-city-card md-reorder-item flex flex-col justify-between gap-4"
      style={
        isActive
          ? {
              backgroundColor: 'var(--md-sys-color-primary-container)',
              color: 'var(--md-sys-color-on-primary-container)',
            }
          : undefined
      }
    >
      {/* Top Row: Name + Drag Handle & Delete */}
      <div className="flex items-center justify-between gap-2">
        {editing ? (
          <input
            type="text"
            value={draftName}
            autoFocus
            maxLength={48}
            aria-label={t(locale, 'timer.editNameAria')}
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
            title={t(locale, 'timer.clickToRename')}
            className="md-state-layer group inline-flex min-w-0 items-center gap-2 rounded-xl border-none bg-transparent px-1 py-0.5 text-left cursor-pointer"
            style={{ color: 'inherit' }}
          >
            <span className="md-title-medium truncate">{displayName}</span>
            <span className="inline-flex shrink-0 opacity-45 transition-opacity group-hover:opacity-100">
              <EditIcon size={14} />
            </span>
          </button>
        )}

        <div className="flex shrink-0 items-center gap-0.5">
          {handleProps !== undefined && <DragHandle {...handleProps} />}
          <IconButton
            icon={<TrashIcon size={17} />}
            label={t(locale, 'timer.deleteTimerAria', { name: displayName })}
            variant="standard"
            size="sm"
            onClick={() => {
              onDelete(timer.id);
            }}
          />
        </div>
      </div>

      {/* Centered Time + Centered Start Button on Next Row */}
      <div className="flex flex-col items-center gap-4 pt-1">
        <span
          className="md-city-time md-tabular-nums text-center"
          style={{ color: 'inherit' }}
        >
          {formatDurationHms(timer.durationMs)}
        </span>

        <Button
          variant={isActive ? 'filled' : 'tonal'}
          size="md"
          leadingIcon={<PlayIcon size={16} />}
          onClick={() => {
            onStart(timer.id);
          }}
          className="min-w-[8.5rem]"
        >
          {t(locale, 'common.start')}
        </Button>
      </div>
    </article>
  );
}
