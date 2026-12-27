import { Button, Card, Chip, ModalWindow, StatsIcon } from '../../ui';

export interface StatisticsWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function StatisticsWindow({ open, onClose }: StatisticsWindowProps) {
  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Statistics"
      subtitle="Local focus history and session insights"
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
            backgroundColor: 'var(--md-sys-color-primary-container)',
            color: 'var(--md-sys-color-on-primary-container)',
          }}
        >
          <StatsIcon size={26} />
        </div>
        <Chip variant="primary">Stage 1 Placeholder</Chip>
        <div className="flex max-w-sm flex-col gap-1.5">
          <h3 className="md-title-large m-0">No statistics recorded yet</h3>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Completed Pomodoro cycles, countdown timers, and stopwatch sessions will be stored locally in IndexedDB and visualized here without external servers.
          </p>
        </div>
      </Card>
    </ModalWindow>
  );
}
