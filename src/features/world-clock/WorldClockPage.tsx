import { Button, Card, Chip, GlobeIcon, PlusIcon } from '../../ui';

export function WorldClockPage() {
  return (
    <section
      aria-labelledby="world-clock-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 id="world-clock-heading" className="md-headline-medium m-0">
              World Clock
            </h1>
            <Chip variant="primary" icon={<GlobeIcon size={14} />}>
              Stage 1 Shell
            </Chip>
          </div>
          <p
            className="md-body-large m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Compare local time and world cities in an adaptive Material Design 3 card grid.
          </p>
        </div>

        <Button
          variant="filled"
          size="lg"
          leadingIcon={<PlusIcon size={20} />}
          disabled
          title="City picker window will be enabled in the World Clock stage"
        >
          Add City
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card variant="elevated" padding="lg" className="flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-2">
            <span className="md-title-medium">Current · Local Time</span>
            <Chip variant="primary">Local</Chip>
          </div>
          <div className="md-display-large md-tabular-nums">--:--</div>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Live local clock and IANA timezone sync will appear here.
          </p>
        </Card>

        <Card variant="filled" padding="lg" className="flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-2">
            <span className="md-title-medium">City · Country</span>
            <Chip>UTC +0</Chip>
          </div>
          <div
            className="md-display-large md-tabular-nums"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            --:--
          </div>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Popular and searchable world cities will populate this responsive grid.
          </p>
        </Card>
      </div>
    </section>
  );
}
