import { useMemo, useState } from 'react';
import {
  searchCities,
  type CityDefinition,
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
  readonly existingCityIds: ReadonlySet<string>;
  readonly onSelectCity: (city: CityDefinition) => void;
}

interface CityRowProps {
  readonly city: CityDefinition;
  readonly alreadyAdded: boolean;
  readonly onSelect: (city: CityDefinition) => void;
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
  existingCityIds,
  onSelectCity,
}: AddCityWindowProps) {
  const [query, setQuery] = useState('');

  const { popular, all } = useMemo(() => searchCities(query), [query]);

  const handleClose = (): void => {
    setQuery('');
    onClose();
  };

  const handleSelect = (city: CityDefinition): void => {
    onSelectCity(city);
    setQuery('');
    onClose();
  };

  const hasResults = popular.length > 0 || all.length > 0;

  return (
    <ModalWindow
      open={open}
      onClose={handleClose}
      title="Add City"
      subtitle="Choose from popular cities or browse all world time zones"
      size="md"
      footer={
        <Button variant="tonal" size="md" onClick={handleClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search city, country, or timezone..."
          ariaLabel="Search cities"
          autoFocus
        />

        {!hasResults ? (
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
              Try searching by city name, country, or IANA timezone.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {popular.length > 0 && (
              <section aria-label="Popular cities" className="md-settings-section">
                <h3 className="md-settings-section-title">Popular Cities</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {popular.map((city) => (
                    <CityRow
                      key={`pop-${city.id}`}
                      city={city}
                      alreadyAdded={existingCityIds.has(city.id)}
                      onSelect={handleSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {all.length > 0 && (
              <section aria-label="All cities" className="md-settings-section">
                <h3 className="md-settings-section-title">
                  All Cities ({all.length})
                </h3>
                <div className="flex flex-col gap-2">
                  {all.map((city) => (
                    <CityRow
                      key={`all-${city.id}`}
                      city={city}
                      alreadyAdded={existingCityIds.has(city.id)}
                      onSelect={handleSelect}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </ModalWindow>
  );
}
