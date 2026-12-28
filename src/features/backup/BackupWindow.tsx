import { useRef, useState } from 'react';
import type { BackupService, FileTransferPort } from '../../application';
import {
  Button,
  DownloadIcon,
  ModalWindow,
  UploadIcon,
} from '../../ui';

export interface BackupWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly backupService: BackupService;
  readonly fileTransfer: FileTransferPort;
}

interface FeedbackMessage {
  readonly kind: 'success' | 'error';
  readonly title: string;
  readonly detail: string;
}

export function BackupWindow({
  open,
  onClose,
  backupService,
  fileTransfer,
}: BackupWindowProps) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleClose = (): void => {
    setFeedback(null);
    onClose();
  };

  const handleExport = async (): Promise<void> => {
    setBusy(true);
    setFeedback(null);
    const result = await backupService.exportBackup();
    setBusy(false);

    if (!result.ok) {
      setFeedback({
        kind: 'error',
        title: 'Export failed',
        detail: result.error.message,
      });
      return;
    }

    const downloadResult = fileTransfer.downloadJsonFile(
      result.value.fileName,
      result.value.json,
    );
    if (!downloadResult.ok) {
      setFeedback({
        kind: 'error',
        title: 'Download failed',
        detail: downloadResult.error.message,
      });
      return;
    }

    const { payload } = result.value;
    setFeedback({
      kind: 'success',
      title: `Downloaded ${result.value.fileName}`,
      detail: `Saved settings, ${payload.worldClocks.length} clocks, ${payload.savedTimers.length} timers, ${payload.alarms.length} alarms, and ${payload.sessions.length} statistics sessions.`,
    });
  };

  const handleImportFile = async (file: File | null): Promise<void> => {
    if (file === null) {
      return;
    }

    setBusy(true);
    setFeedback(null);

    const textResult = await fileTransfer.readTextFile(file);
    if (!textResult.ok) {
      setBusy(false);
      setFeedback({
        kind: 'error',
        title: 'Could not read file',
        detail: textResult.error.message,
      });
      return;
    }

    const importResult = await backupService.importBackup(textResult.value);
    setBusy(false);

    if (!importResult.ok) {
      const detail =
        importResult.error.kind === 'validation'
          ? `${importResult.error.error.code}: ${importResult.error.error.message}${importResult.error.error.field !== undefined ? ` (${importResult.error.error.field})` : ''}`
          : importResult.error.error.message;

      setFeedback({
        kind: 'error',
        title: 'Import rejected — existing data kept intact',
        detail,
      });
      return;
    }

    const restored = importResult.value;
    setFeedback({
      kind: 'success',
      title: 'Backup restored successfully',
      detail: `Restored settings, ${restored.worldClocks.length} clocks, ${restored.savedTimers.length} saved timers, ${restored.alarms.length} alarms, and ${restored.sessions.length} sessions.`,
    });
  };

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title="Export / Import"
      subtitle="Local JSON snapshot of settings, clocks, alarms, and statistics"
      size="md"
      footer={
        <Button variant="surface" size="md" onClick={handleClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Export Panel */}
          <div className="md-stat-panel justify-between">
            <div className="flex flex-col gap-3">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: 'var(--md-sys-color-primary-container)',
                  color: 'var(--md-sys-color-on-primary-container)',
                }}
              >
                <DownloadIcon size={22} />
              </span>

              <div className="flex flex-col gap-1">
                <h3 className="md-title-medium m-0">Export Backup</h3>
                <p
                  className="md-body-small m-0"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  Save a full offline snapshot of your theme, world clocks,
                  saved timers, alarms, and focus sessions.
                </p>
              </div>
            </div>

            <Button
              variant="filled"
              size="lg"
              leadingIcon={<DownloadIcon size={18} />}
              disabled={busy}
              onClick={() => {
                void handleExport();
              }}
              fullWidth
            >
              Export JSON
            </Button>
          </div>

          {/* Import Panel */}
          <div className="md-stat-panel justify-between">
            <div className="flex flex-col gap-3">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: 'var(--md-sys-color-secondary-container)',
                  color: 'var(--md-sys-color-on-secondary-container)',
                }}
              >
                <UploadIcon size={22} />
              </span>

              <div className="flex flex-col gap-1">
                <h3 className="md-title-medium m-0">Import Backup</h3>
                <p
                  className="md-body-small m-0"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  Schema-validates every record before restoring. Invalid or
                  corrupted files are safely rejected.
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label="Select Deax Clock JSON backup file"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                void handleImportFile(file);
                event.target.value = '';
              }}
              className="hidden"
            />

            <Button
              variant="tonal"
              size="lg"
              leadingIcon={<UploadIcon size={18} />}
              disabled={busy}
              onClick={() => {
                fileInputRef.current?.click();
              }}
              fullWidth
            >
              Import JSON
            </Button>
          </div>
        </div>

        {feedback !== null && (
          <div
            role="status"
            className={`md-status-banner ${
              feedback.kind === 'error' ? 'md-status-banner--error' : ''
            }`}
          >
            <div className="md-title-small">{feedback.title}</div>
            <p className="md-body-small m-0 opacity-90">{feedback.detail}</p>
          </div>
        )}
      </div>
    </ModalWindow>
  );
}
