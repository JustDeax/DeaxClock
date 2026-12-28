import { useEffect, useState } from 'react';
import type {
  CityDefinition,
  CitySearchPort,
  CitySearchSource,
  WorldClockItem,
} from '../../application';
import {
  Button,
  CheckIcon,
  Chip,
  GlobeIcon,
  ModalWindow,
  SearchInput,
} from '../../ui';

export interface AddCityWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly existingItems: readonly WorldClockItem[];
  readonly citySearch: CitySearchPort;
  readonly onSelectCity: (city: CityDefinition) => void;
}

const DEBOUNCE_DELAY_MS = 300;

interface CityRowProps {
  readonly city: CityDefinition;
  readonly alreadyAdded: boolean;
  readonly onSelect: (city: CityDefinition) => void;
}

function isCityAlreadyAdded(
  city: CityDefinition,
  existingItems: readonly WorldClockItem[],
): boolean {
  const normalizedName = city.city.trim().toLowerCase();
  return existingItems.some(
    (item) =>
      !item.isCurrentLocal &&
      (item.cityId === city.id ||
        (item.label.trim().toLowerCase() === normalizedName &&
          item.timeZone === city.timeZone)),
  );
}

function CityRow({ city, alreadyAdded, onSelect }: CityRowProps) {
  return (
    <button
      type="button"
      disabled={alreadyAdded}
      onClick={() => {
        onSelect(city);
      }}
      className="md-setting-row md-setting-row--interactive disabled:cursor-default disabled:opacity-60"
    >
      <div className="min-w-0">
        <div className="md-title-medium truncate">{city.city}</div>
        <div
          className="md-body-small truncate"
          style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
        >
          {city.country} · {city.timeZone}
        </div>
      </div>

      {alreadyAdded ? (
        <Chip variant="primary" icon={<CheckIcon size={14} />}>
          Added
        </Chip>
      ) : (
        <span
          className="md-label-medium shrink-0"
          style={{ color: 'var(--md-sys-color-primary)' }}
        >
          Add
        </span>
      )}
    </button>
  );
}

export function AddCityWindow({
  open,
  onClose,
  existingItems,
  citySearch,
  onSelectCity,
}: AddCityWindowProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<readonly CityDefinition[]>([]);
  const [source, setSource] = useState<CitySearchSource>('offline');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setLoading(false);
      setErrorMessage(null);
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setItems(citySearch.listFallbackTimeZones(trimmed));
      setSource('offline');
      setErrorMessage(null);
      setLoading(false);
      return;
    }

    const abortController = new AbortController();
    setLoading(true);

    const timerId = window.setTimeout(() => {
      void citySearch
        .searchCities(trimmed, { signal: abortController.signal })
        .then((response) => {
          if (abortController.signal.aborted) {
            return;
          }
          setItems(response.items);
          setSource(response.source);
          setErrorMessage(response.errorMessage ?? null);
          setLoading(false);
        });
    }, DEBOUNCE_DELAY_MS);

    return () => {
      window.clearTimeout(timerId);
      abortController.abort();
    };
  }, [open, query, citySearch]);

  const handleClose = (): void => {
    setQuery('');
    onClose();
  };

  const handleSelect = (city: CityDefinition): void => {
    onSelectCity(city);
    setQuery('');
    onClose();
  };

  const trimmedQuery = query.trim();
  const isSearchingOnlineQuery = trimmedQuery.length >= 2;

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title="Add City"
      subtitle="Search any city worldwide or pick a local IANA time zone"
      size="md"
      footer={
        <Button variant="surface" size="md" onClick={handleClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Type any city name (EN / RU) or IANA zone..."
          ariaLabel="Search cities"
          autoFocus
        />

        {/* Status Bar: Loading Indicator or Offline Fallback Badge */}
        {loading ? (
          <div
            role="status"
            className="md-setting-row justify-center py-3"
            style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
          >
            <span className="md-status-chip__dot" aria-hidden="true" />
            <span className="md-body-medium">Searching cities...</span>
          </div>
        ) : (
          <>
            {errorMessage !== null && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-[18px] px-4 py-2.5"
                style={{
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                <span className="md-body-small">{errorMessage}</span>
                <Chip>Offline</Chip>
              </div>
            )}

            {items.length === 0 ? (
              <div className="md-empty-state py-10">
                <div className="md-empty-state-icon">
                  <GlobeIcon size={28} />
                </div>
                <p
                  className="md-title-medium m-0"
                  style={{ color: 'var(--md-sys-color-on-surface)' }}
                >
                  No matching cities
                </p>
                <p className="md-body-small m-0">
                  Try another city spelling or an IANA timezone like
                  Asia/Tashkent.
                </p>
              </div>
            ) : (
              <section
                aria-label={
                  isSearchingOnlineQuery ? 'Search results' : 'Local IANA time zones'
                }
                className="md-settings-section"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="md-settings-section-title p-0">
                    {isSearchingOnlineQuery
                      ? source === 'online'
                        ? `Search Results (${items.length})`
                        : `Local IANA Time Zones (${items.length})`
                      : `Local IANA Time Zones (${items.length})`}
                  </h3>

                  {isSearchingOnlineQuery ? (
                    <Chip variant={source === 'online' ? 'primary' : 'surface'}>
                      {source === 'online' ? 'Open-Meteo' : 'Offline IANA'}
                    </Chip>
                  ) : (
                    <span
                      className="md-body-small"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                      }}
                    >
                      Type 2+ letters for global search
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  {items.map((city) => (
                    <CityRow
                      key={city.id}
                      city={city}
                      alreadyAdded={isCityAlreadyAdded(city, existingItems)}
                      onSelect={handleSelect}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </ModalWindow>
  );
}
