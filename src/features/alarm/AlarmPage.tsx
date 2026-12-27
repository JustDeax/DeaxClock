import { AlarmIcon, Button, Card, Chip, PlusIcon } from '../../ui';

export function AlarmPage() {
  return (
    <section
      aria-labelledby="alarm-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 id="alarm-heading" className="md-headline-medium m-0">
              Alarm
            </h1>
            <Chip variant="primary" icon={<AlarmIcon size={14} />}>
              Stage 1 Shell
            </Chip>
          </div>
          <p
            className="md-body-large m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Client-side alarms powered by Web Audio synthesis and browser notifications.
          </p>
        </div>

        <Button
          variant="filled"
          size="lg"
          leadingIcon={<PlusIcon size={20} />}
          disabled
          title="Alarm creation window will be enabled in the Alarm stage"
        >
          Add Alarm
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card variant="filled" padding="lg" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="md-display-small md-tabular-nums">07:30</span>
            <Chip>Off</Chip>
          </div>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Alarm cards with next trigger countdown, off / once / always modes, and edit menu will be added here.
          </p>
        </Card>
      </div>
    </section>
  );
}
