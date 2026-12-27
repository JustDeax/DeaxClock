import { useRef, useState } from 'react';
import type { BackupService, FileTransferPort } from '../../application';
import {
  Button,
  Card,
  Chip,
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
      subtitle="Portable schema-validated JSON backup (100% offline)"
      size="md"
      footer={
        <Button variant="tonal" size="md" onClick={handleClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Export Card */}
          <Card
            variant="filled"
            padding="md"
            className="flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="md-title-medium m-0">Export Backup</h3>
                <Chip variant="primary">v1 JSON</Chip>
              </div>
              <p
                className="md-body-small m-0"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                Downloads a full local snapshot of your theme, world clocks, timers, alarms, active states, and IndexedDB history.
              </p>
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
              Download JSON
            </Button>
          </Card>

          {/* Import Card */}
          <Card
            variant="filled"
            padding="md"
            className="flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="md-title-medium m-0">Import Backup</h3>
                <Chip variant="tertiary">Validated</Chip>
              </div>
              <p
                className="md-body-small m-0"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                Validates schema version and every record before replacing local state. Corrupt files are safely rejected.
              </p>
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
              Import JSON File
            </Button>
          </Card>
        </div>

        {feedback !== null && (
          <Card
            variant="outlined"
            padding="sm"
            role="status"
            style={{
              backgroundColor:
                feedback.kind === 'error'
                  ? 'var(--md-sys-color-error-container)'
                  : 'var(--md-sys-color-primary-container)',
              color:
                feedback.kind === 'error'
                  ? 'var(--md-sys-color-on-error-container)'
                  : 'var(--md-sys-color-on-primary-container)',
              borderColor: 'transparent',
            }}
          >
            <div className="md-title-small">{feedback.title}</div>
            <p className="md-body-small m-0 mt-1">{feedback.detail}</p>
          </Card>
        )}
      </div>
    </ModalWindow>
  );
}
