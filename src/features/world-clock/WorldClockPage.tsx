import { useMemo, useState, useSyncExternalStore } from 'react';
import type { WorldClockController } from '../../application';
import {
  Button,
  Card,
  Chip,
  IconButton,
  PlusIcon,
  TrashIcon,
} from '../../ui';
import { AddCityWindow } from './AddCityWindow';

export interface WorldClockPageProps {
  readonly controller: WorldClockController;
}

function formatDayDiffLabel(dayDifference: -1 | 0 | 1): string | null {
  if (dayDifference === 1) {
    return 'Tomorrow';
  }
  if (dayDifference === -1) {
    return 'Yesterday';
  }
  return null;
}

export function WorldClockPage({ controller }: WorldClockPageProps) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [addWindowOpen, setAddWindowOpen] = useState(false);

  const existingCityIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of view.state.items) {
      if (item.cityId !== null) {
        ids.add(item.cityId);
      }
    }
    return ids;
  }, [view.state.items]);

  return (
    <section
      aria-labelledby="world-clock-heading"
      className="md-animate-page flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 id="world-clock-heading" className="md-headline-medium m-0">
            World Clock
          </h1>
          <p
            className="md-body-medium m-0"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            Local timezone: {view.localTimeZone}
          </p>
        </div>

        <Button
          variant="filled"
          size="xl"
          leadingIcon={<PlusIcon size={22} />}
          onClick={() => {
            setAddWindowOpen(true);
          }}
        >
          Add City
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {view.snapshots.map((snap) => {
          const { item } = snap;
          const dayDiffLabel = formatDayDiffLabel(snap.dayDifference);
          const headingText = item.isCurrentLocal
            ? 'Current'
            : item.country.length > 0
              ? `${item.label}, ${item.country}`
              : item.label;

          return (
            <Card
              key={item.id}
              variant={item.isCurrentLocal ? 'elevated' : 'filled'}
              padding="lg"
              interactive
              className="flex flex-col justify-between gap-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="md-title-large m-0 truncate">
                      {headingText}
                    </h2>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Chip variant={item.isCurrentLocal ? 'primary' : 'surface'}>
                      {snap.utcOffsetLabel}
                    </Chip>
                    {dayDiffLabel !== null && (
                      <Chip variant="tertiary">{dayDiffLabel}</Chip>
                    )}
                  </div>
                </div>

                {!item.isCurrentLocal && (
                  <IconButton
                    icon={<TrashIcon size={18} />}
                    label={`Remove ${item.label}`}
                    variant="standard"
                    size="sm"
                    onClick={() => {
                      controller.removeClock(item.id);
                    }}
                  />
                )}
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="md-display-large md-tabular-nums">
                    {snap.formattedTime}
                  </span>
                  <span
                    className="md-title-large md-tabular-nums"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    :{snap.formattedSeconds}
                  </span>
                </div>
                <span
                  className="md-body-medium"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  {snap.formattedDate}
                </span>
              </div>
            </Card>
          );
        })}
      </div>

      <AddCityWindow
        open={addWindowOpen}
        onClose={() => {
          setAddWindowOpen(false);
        }}
        existingCityIds={existingCityIds}
        onSelectCity={(city) => {
          controller.addCity(city);
        }}
      />
    </section>
  );
}
