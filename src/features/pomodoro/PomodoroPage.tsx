import {
  Button,
  Card,
  Chip,
  CircularProgress,
  PomodoroIcon,
  Switch,
} from '../../ui';

export function PomodoroPage() {
  return (
    <section
      aria-labelledby="pomodoro-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 id="pomodoro-heading" className="md-headline-medium m-0">
          Pomodoro
        </h1>
        <Chip variant="primary" icon={<PomodoroIcon size={14} />}>
          Stage 1 Shell
        </Chip>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card
          variant="elevated"
          padding="lg"
          className="flex flex-col items-center justify-center gap-6 lg:col-span-7"
        >
          <CircularProgress
            progress={0.75}
            size={240}
            strokeWidth={11}
            ariaLabel="Pomodoro focus preview"
          >
            <Chip variant="tertiary">Work Time</Chip>
            <span className="md-display-medium md-tabular-nums mt-2">25:00</span>
          </CircularProgress>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="tonal" size="lg" disabled>
              Next Phase
            </Button>
            <Button variant="filled" size="xl" disabled>
              Start
            </Button>
            <Button variant="outlined" size="lg" disabled>
              Reset
            </Button>
          </div>
        </Card>

        <Card variant="filled" padding="lg" className="flex flex-col justify-between gap-5 lg:col-span-5">
          <div className="flex flex-col gap-2">
            <h2 className="md-title-large m-0">Cycle Configuration</h2>
            <p
              className="md-body-medium m-0"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Work, short break, and long break barrel controls will be wired here in the Pomodoro stage.
            </p>
          </div>

          <Switch
            checked={false}
            onCheckedChange={() => undefined}
            label="Enable long break"
            description="Schedule extended rest intervals after completed work cycles."
            disabled
          />

          <div
            className="rounded-2xl p-4"
            style={{ backgroundColor: 'var(--md-sys-color-surface-container-high)' }}
          >
            <span
              className="md-label-medium uppercase"
              style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Current Status
            </span>
            <p className="md-title-medium m-0 mt-1">
              Work · Cycle 0 · Total 00:00
            </p>
          </div>
        </Card>
      </div>
    </section>
  );
}
