import { useRef, useState } from 'react';
import {
  t,
  type AppLocale,
  type BackupImportError,
  type BackupService,
  type FileTransferPort,
} from '../../application';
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
  readonly locale: AppLocale;
}

interface FeedbackMessage {
  readonly kind: 'success' | 'error';
  readonly title: string;
  readonly detail: string;
}

function getBackupImportErrorDetail(
  locale: AppLocale,
  error: BackupImportError,
): string {
  if (error.kind === 'storage') {
    return t(locale, 'backup.error.storageFailed');
  }
  if (
    error.error.code === 'UNSUPPORTED_BACKUP_VERSION' ||
    error.error.code === 'UNSUPPORTED_SCHEMA_VERSION'
  ) {
    return t(locale, 'backup.error.unsupportedVersion');
  }
  return t(locale, 'backup.error.invalidFormat');
}

export function BackupWindow({
  open,
  onClose,
  backupService,
  fileTransfer,
  locale,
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
        title: t(locale, 'backup.exportFailed'),
        detail: t(locale, 'backup.error.exportFailed'),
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
        title: t(locale, 'backup.downloadFailed'),
        detail: t(locale, 'backup.error.downloadFailed'),
      });
      return;
    }

    const { payload } = result.value;
    setFeedback({
      kind: 'success',
      title: t(locale, 'backup.downloadedTitle', {
        fileName: result.value.fileName,
      }),
      detail: t(locale, 'backup.exportedDetail', {
        clocks: payload.worldClocks.length,
        timers: payload.savedTimers.length,
        alarms: payload.alarms.length,
        sessions: payload.sessions.length,
      }),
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
        title: t(locale, 'backup.readFailed'),
        detail: t(locale, 'backup.error.readFailed'),
      });
      return;
    }

    const importResult = await backupService.importBackup(textResult.value);
    setBusy(false);

    if (!importResult.ok) {
      setFeedback({
        kind: 'error',
        title: t(locale, 'backup.importRejected'),
        detail: getBackupImportErrorDetail(locale, importResult.error),
      });
      return;
    }

    const restored = importResult.value;
    const restoredLocale = restored.settings.locale;
    setFeedback({
      kind: 'success',
      title: t(restoredLocale, 'backup.restoredTitle'),
      detail: t(restoredLocale, 'backup.restoredDetail', {
        clocks: restored.worldClocks.length,
        timers: restored.savedTimers.length,
        alarms: restored.alarms.length,
        sessions: restored.sessions.length,
      }),
    });
  };

  const modalTitle = t(locale, 'backup.title');

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title={modalTitle}
      subtitle={t(locale, 'backup.subtitle')}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="md"
      footer={
        <Button variant="surface" size="md" onClick={handleClose}>
          {t(locale, 'common.close')}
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
                <h3 className="md-title-medium m-0">
                  {t(locale, 'backup.exportTitle')}
                </h3>
                <p
                  className="md-body-small m-0"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  {t(locale, 'backup.exportDesc')}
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
              {t(locale, 'backup.exportBtn')}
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
                <h3 className="md-title-medium m-0">
                  {t(locale, 'backup.importTitle')}
                </h3>
                <p
                  className="md-body-small m-0"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  {t(locale, 'backup.importDesc')}
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label={t(locale, 'backup.selectFileAria')}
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
              {t(locale, 'backup.importBtn')}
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
