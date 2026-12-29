import { useEffect, useMemo, useState } from 'react';
import {
  formatUtcOffset,
  getUtcOffsetMinutes,
  t,
  type AppLocale,
  type CityDefinition,
  type CitySearchPort,
  type CitySearchSource,
  type WorldClockItem,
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
  readonly locale: AppLocale;
  readonly onSelectCity: (city: CityDefinition) => void;
}

const DEBOUNCE_DELAY_MS = 300;

interface CityRowProps {
  readonly city: CityDefinition;
  readonly utcOffset: string;
  readonly alreadyAdded: boolean;
  readonly addedLabel: string;
  readonly addLabel: string;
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

function CityRow({
  city,
  utcOffset,
  alreadyAdded,
  addedLabel,
  addLabel,
  onSelect,
}: CityRowProps) {
  const subtitle =
    city.country.length > 0 ? `${city.country} · ${utcOffset}` : utcOffset;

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
          {subtitle}
        </div>
      </div>

      {alreadyAdded ? (
        <Chip variant="primary" icon={<CheckIcon size={14} />}>
          {addedLabel}
        </Chip>
      ) : (
        <span
          className="md-label-medium shrink-0"
          style={{ color: 'var(--md-sys-color-primary)' }}
        >
          {addLabel}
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
  locale,
  onSelectCity,
}: AddCityWindowProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<readonly CityDefinition[]>([]);
  const [source, setSource] = useState<CitySearchSource>('offline');
  const [hasFallbackError, setHasFallbackError] = useState(false);
  const [loading, setLoading] = useState(false);
  const nowMs = useMemo(() => {
    void open;
    return Date.now();
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setLoading(false);
      setHasFallbackError(false);
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setItems(citySearch.listFallbackTimeZones(trimmed));
      setSource('offline');
      setHasFallbackError(false);
      setLoading(false);
      return;
    }

    const abortController = new AbortController();
    setLoading(true);

    const timerId = window.setTimeout(() => {
      void citySearch
        .searchCities(trimmed, {
          language: locale,
          signal: abortController.signal,
        })
        .then((response) => {
          if (abortController.signal.aborted) {
            return;
          }
          setItems(response.items);
          setSource(response.source);
          setHasFallbackError(response.errorMessage !== undefined);
          setLoading(false);
        });
    }, DEBOUNCE_DELAY_MS);

    return () => {
      window.clearTimeout(timerId);
      abortController.abort();
    };
  }, [open, query, citySearch, locale]);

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
  const modalTitle = t(locale, 'worldClock.addModalTitle');

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title={modalTitle}
      subtitle={t(locale, 'worldClock.addModalSubtitle')}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="md"
      footer={
        <Button variant="surface" size="md" onClick={handleClose}>
          {t(locale, 'common.close')}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={t(locale, 'worldClock.searchPlaceholder')}
          ariaLabel={t(locale, 'worldClock.searchAria')}
          clearLabel={t(locale, 'common.clearSearch')}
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
            <span className="md-body-medium">
              {t(locale, 'worldClock.searching')}
            </span>
          </div>
        ) : (
          <>
            {hasFallbackError && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-[18px] px-4 py-2.5"
                style={{
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                <span className="md-body-small">
                  {t(locale, 'worldClock.offlineNotice')}
                </span>
                <Chip>{t(locale, 'worldClock.offline')}</Chip>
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
                  {t(locale, 'worldClock.noMatchesTitle')}
                </p>
                <p className="md-body-small m-0">
                  {t(locale, 'worldClock.noMatchesHint')}
                </p>
              </div>
            ) : (
              <section
                aria-label={
                  isSearchingOnlineQuery
                    ? t(locale, 'worldClock.searchResultsAria')
                    : t(locale, 'worldClock.localZonesAria')
                }
                className="md-settings-section"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="md-settings-section-title p-0">
                    {isSearchingOnlineQuery && source === 'online'
                      ? t(locale, 'worldClock.searchResultsHeading', {
                          count: items.length,
                        })
                      : t(locale, 'worldClock.localZonesHeading', {
                          count: items.length,
                        })}
                  </h3>

                  {isSearchingOnlineQuery ? (
                    source === 'offline' ? (
                      <Chip variant="surface">
                        {t(locale, 'worldClock.offline')}
                      </Chip>
                    ) : null
                  ) : (
                    <span
                      className="md-body-small"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                      }}
                    >
                      {t(locale, 'worldClock.typeTwoCharsHint')}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  {items.map((city) => (
                    <CityRow
                      key={city.id}
                      city={city}
                      utcOffset={formatUtcOffset(
                        getUtcOffsetMinutes(city.timeZone, nowMs),
                      )}
                      alreadyAdded={isCityAlreadyAdded(city, existingItems)}
                      addedLabel={t(locale, 'worldClock.added')}
                      addLabel={t(locale, 'worldClock.add')}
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
