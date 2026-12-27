import { Button, Card, Chip, StopwatchIcon } from '../../ui';

export function StopwatchPage() {
  return (
    <section
      aria-labelledby="stopwatch-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 id="stopwatch-heading" className="md-headline-medium m-0">
          Stopwatch
        </h1>
        <Chip variant="primary" icon={<StopwatchIcon size={14} />}>
          Stage 1 Shell
        </Chip>
      </div>

      <Card variant="elevated" padding="lg" className="flex flex-col items-center gap-7 py-10">
        <div className="md-display-large md-tabular-nums tracking-tight">
          00:00.00
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="tonal" size="lg" disabled>
            Lap
          </Button>
          <Button variant="filled" size="xl" disabled>
            Start
          </Button>
          <Button variant="outlined" size="lg" disabled>
            Reset
          </Button>
        </div>
      </Card>

      <Card variant="filled" padding="md">
        <div className="flex items-center justify-between gap-4">
          <span className="md-title-medium">Laps</span>
          <span
            className="md-body-medium"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Lap split cards (Index · Time · Delta) will appear here.
          </span>
        </div>
      </Card>
    </section>
  );
}
