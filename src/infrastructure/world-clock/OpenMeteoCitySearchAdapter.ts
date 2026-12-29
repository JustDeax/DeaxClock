import {
  createCityFromIanaTimeZone,
  deduplicateCities,
  filterCitiesByQuery,
  isNonEmptyString,
  isPlainObject,
  isValidTimeZone,
  parseIanaTimeZone,
  type CityDefinition,
} from '../../domain';
import type {
  CitySearchOptions,
  CitySearchPort,
  CitySearchResponse,
} from '../../application';

const OPEN_METEO_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const DEFAULT_RESULT_COUNT = 15;
const DEFAULT_TIMEOUT_MS = 4_500;
const DEFAULT_EMPTY_FALLBACK_LIMIT = 40;
const DEFAULT_SEARCH_FALLBACK_LIMIT = 60;

interface IntlWithSupportedValues {
  readonly supportedValuesOf?: (key: 'timeZone') => readonly string[];
}

interface OpenMeteoGeocodingRecord {
  readonly id: number | string;
  readonly name: string;
  readonly timezone: string;
  readonly country?: string;
  readonly admin1?: string;
}

export interface OpenMeteoCitySearchAdapterOptions {
  readonly fetchFn?: typeof fetch;
  readonly getSupportedTimeZones?: () => readonly string[];
  readonly timeoutMs?: number;
  readonly resultCount?: number;
}

function isOpenMeteoRecord(raw: unknown): raw is OpenMeteoGeocodingRecord {
  if (!isPlainObject(raw)) {
    return false;
  }
  const id = raw['id'];
  const name = raw['name'];
  const timezone = raw['timezone'];
  const country = raw['country'];
  const admin1 = raw['admin1'];

  const validId =
    (typeof id === 'number' && Number.isFinite(id)) || isNonEmptyString(id);
  if (!validId || !isNonEmptyString(name) || !isNonEmptyString(timezone)) {
    return false;
  }
  if (country !== undefined && typeof country !== 'string') {
    return false;
  }
  if (admin1 !== undefined && typeof admin1 !== 'string') {
    return false;
  }
  return true;
}

function detectBrowserLanguage(): string {
  if (typeof navigator === 'undefined' || !isNonEmptyString(navigator.language)) {
    return 'en';
  }
  const primary = navigator.language.split(/[-_]/)[0]?.toLowerCase() ?? 'en';
  return /^[a-z]{2}$/.test(primary) ? primary : 'en';
}

function readBrowserSupportedTimeZones(): readonly string[] {
  const intlObj = Intl as unknown as IntlWithSupportedValues;
  if (typeof intlObj.supportedValuesOf === 'function') {
    try {
      const supported = intlObj.supportedValuesOf('timeZone');
      if (Array.isArray(supported) && supported.length > 0) {
        return supported;
      }
    } catch (error: unknown) {
      console.warn('Intl.supportedValuesOf("timeZone") unavailable:', error);
    }
  }

  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isNonEmptyString(resolved) ? [resolved, 'UTC'] : ['UTC'];
  } catch (error: unknown) {
    console.warn('Unable to inspect browser time zones:', error);
    return ['UTC'];
  }
}

function mapOpenMeteoRecordToCity(
  record: OpenMeteoGeocodingRecord,
): CityDefinition | null {
  const timeZone = record.timezone.trim();
  if (!isValidTimeZone(timeZone)) {
    return null;
  }

  const cityName = record.name.trim();
  const countryName = record.country?.trim() ?? '';
  const adminName = record.admin1?.trim() ?? '';

  let locationMeta = countryName;
  if (
    adminName.length > 0 &&
    adminName.toLowerCase() !== cityName.toLowerCase() &&
    adminName.toLowerCase() !== countryName.toLowerCase()
  ) {
    locationMeta =
      countryName.length > 0 ? `${adminName}, ${countryName}` : adminName;
  }
  if (locationMeta.length === 0) {
    locationMeta = parseIanaTimeZone(timeZone).region || 'UTC';
  }

  return {
    id: `om-${String(record.id)}`,
    city: cityName,
    country: locationMeta,
    timeZone,
  };
}

export class OpenMeteoCitySearchAdapter implements CitySearchPort {
  private readonly fetchFn: typeof fetch | null;
  private readonly getSupportedTimeZones: () => readonly string[];
  private readonly timeoutMs: number;
  private readonly resultCount: number;
  private readonly cache = new Map<string, readonly CityDefinition[]>();
  private cachedFallbackCities: readonly CityDefinition[] | null = null;

  public constructor(options: OpenMeteoCitySearchAdapterOptions = {}) {
    this.fetchFn =
      options.fetchFn ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.getSupportedTimeZones =
      options.getSupportedTimeZones ?? readBrowserSupportedTimeZones;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.resultCount = options.resultCount ?? DEFAULT_RESULT_COUNT;
  }

  public listFallbackTimeZones(query: string): readonly CityDefinition[] {
    const all = this.getFallbackCatalog();
    const trimmed = query.trim();
    const limit =
      trimmed.length === 0
        ? DEFAULT_EMPTY_FALLBACK_LIMIT
        : DEFAULT_SEARCH_FALLBACK_LIMIT;
    return filterCitiesByQuery(all, trimmed).slice(0, limit);
  }

  public async searchCities(
    query: string,
    options?: CitySearchOptions,
  ): Promise<CitySearchResponse> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return {
        items: this.listFallbackTimeZones(trimmed),
        source: 'offline',
      };
    }

    const language = (options?.language ?? detectBrowserLanguage()).toLowerCase();
    const cacheKey = `${trimmed.toLowerCase()}|${language}`;
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) {
      return {
        items: cached,
        source: 'online',
      };
    }

    if (this.fetchFn === null) {
      return {
        items: this.listFallbackTimeZones(trimmed),
        source: 'offline',
        errorMessage:
          'Online search unavailable — showing built-in cities and time zones.',
      };
    }

    const externalSignal = options?.signal;
    if (externalSignal?.aborted) {
      return {
        items: [],
        source: 'offline',
      };
    }

    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = (): void => {
      controller.abort();
    };
    if (externalSignal !== undefined) {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutHandle = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    try {
      const url = `${OPEN_METEO_ENDPOINT}?name=${encodeURIComponent(trimmed)}&count=${this.resultCount}&language=${encodeURIComponent(language)}&format=json`;
      const response = await this.fetchFn(url, {
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          items: this.listFallbackTimeZones(trimmed),
          source: 'offline',
          errorMessage: `Online search failed (HTTP ${response.status}) — showing built-in cities and time zones.`,
        };
      }

      const rawJson: unknown = await response.json();
      if (!isPlainObject(rawJson)) {
        return {
          items: this.listFallbackTimeZones(trimmed),
          source: 'offline',
          errorMessage:
            'Unexpected search response — showing built-in cities and time zones.',
        };
      }

      const rawResults = rawJson['results'];
      if (rawResults === undefined) {
        // Valid 0-match response from Open-Meteo; still allow direct IANA queries like "Asia/Tashkent"
        const ianaMatches = this.listFallbackTimeZones(trimmed);
        if (ianaMatches.length > 0 && trimmed.includes('/')) {
          return {
            items: ianaMatches,
            source: 'offline',
          };
        }
        this.cache.set(cacheKey, []);
        return {
          items: [],
          source: 'online',
        };
      }

      if (!Array.isArray(rawResults)) {
        return {
          items: this.listFallbackTimeZones(trimmed),
          source: 'offline',
          errorMessage:
            'Unexpected search response — showing built-in cities and time zones.',
        };
      }

      const mapped: CityDefinition[] = [];
      for (const entry of rawResults) {
        if (!isOpenMeteoRecord(entry)) {
          continue;
        }
        const city = mapOpenMeteoRecordToCity(entry);
        if (city !== null) {
          mapped.push(city);
        }
      }

      const deduplicated = deduplicateCities(mapped);
      this.cache.set(cacheKey, deduplicated);
      return {
        items: deduplicated,
        source: 'online',
      };
    } catch (error: unknown) {
      if (externalSignal?.aborted) {
        return {
          items: [],
          source: 'offline',
        };
      }
      const reason = timedOut
        ? 'Search timed out — showing built-in cities and time zones.'
        : 'Offline mode — showing built-in cities and time zones.';
      console.warn('City search failed, using built-in fallback:', error);
      return {
        items: this.listFallbackTimeZones(trimmed),
        source: 'offline',
        errorMessage: reason,
      };
    } finally {
      globalThis.clearTimeout(timeoutHandle);
      if (externalSignal !== undefined) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  private getFallbackCatalog(): readonly CityDefinition[] {
    if (this.cachedFallbackCities !== null) {
      return this.cachedFallbackCities;
    }

    const rawZones = this.getSupportedTimeZones();
    const cities: CityDefinition[] = [];
    for (const zone of rawZones) {
      if (!isNonEmptyString(zone)) {
        continue;
      }
      if (zone.startsWith('Etc/') && zone !== 'Etc/UTC') {
        continue;
      }
      if (!isValidTimeZone(zone)) {
        continue;
      }
      cities.push(
        createCityFromIanaTimeZone(zone === 'Etc/UTC' ? 'UTC' : zone),
      );
    }

    this.cachedFallbackCities = deduplicateCities(cities).slice().sort((a, b) =>
      a.city.localeCompare(b.city),
    );
    return this.cachedFallbackCities;
  }
}
