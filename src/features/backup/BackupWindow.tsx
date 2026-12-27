import { Button, Card, Chip, ModalWindow, TransferIcon } from '../../ui';

export interface BackupWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function BackupWindow({ open, onClose }: BackupWindowProps) {
  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Export / Import"
      subtitle="Portable local JSON backup for all settings and clocks"
      size="md"
      footer={
        <Button variant="tonal" size="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      <Card
        variant="filled"
        padding="lg"
        className="flex flex-col items-center gap-4 text-center"
      >
        <div
          className="flex h-14 w-14 items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--md-sys-color-tertiary-container)',
            color: 'var(--md-sys-color-on-tertiary-container)',
          }}
        >
          <TransferIcon size={26} />
        </div>
        <Chip variant="tertiary">Stage 1 Placeholder</Chip>
        <div className="flex max-w-sm flex-col gap-1.5">
          <h3 className="md-title-large m-0">Local Backup Tools</h3>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Schema-validated JSON export and import for your world clocks, saved timers, alarms, sessions, and theme settings will live in this window.
          </p>
        </div>
      </Card>
    </ModalWindow>
  );
}
