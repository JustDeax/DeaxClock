import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  WORLD_CITIES,
  type WorldClockController,
} from '../../application';
import {
  Button,
  Chip,
  DragHandle,
  IconButton,
  PlusIcon,
  TrashIcon,
  useGridReorder,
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

function formatRelativeOffsetLabel(
  cityOffsetMinutes: number,
  localOffsetMinutes: number,
): string {
  const diffMinutes = cityOffsetMinutes - localOffsetMinutes;
  if (diffMinutes === 0) {
    return 'Same time';
  }
  const sign = diffMinutes > 0 ? '+' : '-';
  const abs = Math.abs(diffMinutes);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  if (minutes === 0) {
    return `${sign}${hours}h`;
  }
  return `${sign}${hours}h ${minutes}m`;
}

function splitClockHoursMinutes(
  formattedTime: string,
  hours: number,
  minutes: number,
): readonly [string, string] {
  const colonIdx = formattedTime.indexOf(':');
  if (colonIdx !== -1) {
    return [
      formattedTime.slice(0, colonIdx),
      formattedTime.slice(colonIdx + 1),
    ];
  }
  return [String(hours).padStart(2, '0'), String(minutes).padStart(2, '0')];
}

function formatLocalLocationLabel(timeZone: string): string {
  const matchedCity = WORLD_CITIES.find((city) => city.timeZone === timeZone);
  if (matchedCity !== undefined) {
    return `${matchedCity.city}, ${matchedCity.country}`;
  }
  const segments = timeZone.split('/').filter((part) => part.length > 0);
  if (segments.length >= 2) {
    const cityPart = (segments[segments.length - 1] ?? '').replace(/_/g, ' ');
    const regionPart = (segments[0] ?? '').replace(/_/g, ' ');
    return `${cityPart}, ${regionPart}`;
  }
  return timeZone.replace(/_/g, ' ');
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

  const currentSnap = useMemo(
    () =>
      view.snapshots.find((snap) => snap.item.isCurrentLocal) ??
      view.snapshots[0] ??
      null,
    [view.snapshots],
  );

  const otherSnaps = useMemo(
    () =>
      view.snapshots.filter(
        (snap) => currentSnap === null || snap.item.id !== currentSnap.item.id,
      ),
    [view.snapshots, currentSnap],
  );

  const otherClockIds = useMemo(
    () => otherSnaps.map((snap) => snap.item.id),
    [otherSnaps],
  );

  const reorder = useGridReorder({
    ids: otherClockIds,
    onReorder: (orderedIds) => {
      controller.reorderClocks(orderedIds);
    },
  });

  const localOffsetMinutes = currentSnap?.utcOffsetMinutes ?? 0;
  const localLocationLabel = useMemo(
    () => formatLocalLocationLabel(view.localTimeZone),
    [view.localTimeZone],
  );

  return (
    <section
      aria-label="World Clock"
      className="md-animate-page flex flex-1 flex-col gap-8"
    >
      {/* Hero Local Clock Stage directly on surface */}
      {currentSnap !== null && (
        <div
          className={`md-center-stage ${otherSnaps.length > 0 ? 'md-center-stage--top' : ''}`}
        >
          <div className="md-clock-date-pill flex-wrap justify-center text-center">
            <span>{currentSnap.formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span>{localLocationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{currentSnap.utcOffsetLabel}</span>
          </div>

          <div
            role="timer"
            aria-live="off"
            aria-label="Current local time"
            className="md-clock-hero md-tabular-nums"
          >
            {(() => {
              const [hh, mm] = splitClockHoursMinutes(
                currentSnap.formattedTime,
                currentSnap.hours,
                currentSnap.minutes,
              );
              return (
                <>
                  <span className="md-clock-hero__hm">
                    <span>{hh}</span>
                    <span aria-hidden="true" className="md-clock-hero__colon">
                      :
                    </span>
                    <span>{mm}</span>
                  </span>
                  <span className="md-clock-hero__seconds">
                    {currentSnap.formattedSeconds}
                  </span>
                </>
              );
            })()}
          </div>

          {/* World Clock Section (Always Visible, Matching Saved Timers Layout) */}
          <section
            aria-labelledby="world-clock-list-heading"
            className="mt-2 flex w-full max-w-[920px] flex-col gap-4 pb-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="world-clock-list-heading"
                className="md-title-medium m-0"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                World Clock
                {otherSnaps.length > 0 ? ` (${otherSnaps.length})` : ''}
              </h2>

              <Button
                variant="tonal"
                size="sm"
                leadingIcon={<PlusIcon size={16} />}
                onClick={() => {
                  setAddWindowOpen(true);
                }}
              >
                Add City
              </Button>
            </div>

            {otherSnaps.length > 0 && (
              <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {otherSnaps.map((snap) => {
                  const { item } = snap;
                  const dayDiffLabel = formatDayDiffLabel(snap.dayDifference);
                  const relOffsetLabel = formatRelativeOffsetLabel(
                    snap.utcOffsetMinutes,
                    localOffsetMinutes,
                  );
                  const subtitle =
                    item.country.length > 0
                      ? `${item.country} · ${snap.utcOffsetLabel}`
                      : snap.utcOffsetLabel;

                  return (
                    <article
                      key={item.id}
                      {...reorder.getItemProps(item.id)}
                      className="md-city-card md-reorder-item flex flex-col justify-between gap-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="md-title-large m-0 truncate">
                            {item.label}
                          </h3>
                          <p
                            className="md-body-small m-0 mt-1 truncate"
                            style={{
                              color: 'var(--md-sys-color-on-surface-variant)',
                            }}
                          >
                            {subtitle}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          {reorder.canReorder && (
                            <DragHandle
                              {...reorder.getHandleProps(item.id, item.label)}
                            />
                          )}
                          <IconButton
                            icon={<TrashIcon size={18} />}
                            label={`Remove ${item.label}`}
                            variant="standard"
                            size="sm"
                            onClick={() => {
                              controller.removeClock(item.id);
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="flex items-baseline gap-1.5">
                          <span className="md-city-time md-tabular-nums">
                            {snap.formattedTime}
                          </span>
                          <span
                            className="md-title-medium md-tabular-nums"
                            style={{
                              color: 'var(--md-sys-color-on-surface-variant)',
                            }}
                          >
                            {snap.formattedSeconds}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Chip variant="primary">{relOffsetLabel}</Chip>
                          {dayDiffLabel !== null && (
                            <Chip variant="tertiary">{dayDiffLabel}</Chip>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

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
