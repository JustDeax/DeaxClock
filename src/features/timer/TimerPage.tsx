import {
  Barrel,
  Button,
  Card,
  Chip,
  CircularProgress,
  HourglassIcon,
  PlusIcon,
} from '../../ui';

export function TimerPage() {
  return (
    <section
      aria-labelledby="timer-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 id="timer-heading" className="md-headline-medium m-0">
          Timer
        </h1>
        <Chip variant="primary" icon={<HourglassIcon size={14} />}>
          Stage 1 Shell
        </Chip>
      </div>

      <Card variant="elevated" padding="lg" className="flex flex-col items-center gap-8">
        <div className="flex flex-wrap items-center justify-center gap-8">
          <CircularProgress progress={0.68} size={220} strokeWidth={10} ariaLabel="Timer preview">
            <span
              className="md-label-medium uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Preview
            </span>
            <span className="md-display-small md-tabular-nums mt-1">00:15:00</span>
          </CircularProgress>

          <div className="flex items-center gap-2 sm:gap-3">
            <Barrel value={0} min={0} max={99} active={false} label="Hours" />
            <span className="md-display-medium pb-6">:</span>
            <Barrel value={15} min={0} max={59} active={false} label="Minutes" />
            <span className="md-display-medium pb-6">:</span>
            <Barrel value={0} min={0} max={59} active={false} label="Seconds" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="tonal" size="lg" disabled>
            Saved Timers
          </Button>
          <Button variant="filled" size="xl" disabled>
            Start
          </Button>
          <Button variant="outlined" size="lg" disabled>
            Reset
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card
          variant="outlined"
          padding="md"
          className="flex min-h-[7.5rem] items-center justify-center border-dashed"
        >
          <Button variant="tonal" size="lg" leadingIcon={<PlusIcon size={20} />} disabled>
            Add Saved Timer
          </Button>
        </Card>
      </div>
    </section>
  );
}
