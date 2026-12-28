import type { CityDefinition } from './types';

export interface ParsedIanaTimeZone {
  readonly city: string;
  readonly region: string;
  readonly timeZone: string;
}

function humanizeSegment(segment: string): string {
  return segment.replace(/_/g, ' ').trim();
}

export function parseIanaTimeZone(timeZone: string): ParsedIanaTimeZone {
  const trimmed = timeZone.trim();
  const segments = trimmed.split('/').filter((part) => part.length > 0);

  if (segments.length === 0) {
    return { city: 'UTC', region: '', timeZone: 'UTC' };
  }

  if (segments.length === 1) {
    const only = humanizeSegment(segments[0] ?? 'UTC');
    return { city: only, region: '', timeZone: trimmed };
  }

  const city = humanizeSegment(segments[segments.length - 1] ?? trimmed);
  const middle = segments.slice(1, -1).map(humanizeSegment);
  const topRegion = humanizeSegment(segments[0] ?? '');
  const region =
    middle.length > 0 ? `${middle.join(', ')}, ${topRegion}` : topRegion;

  return {
    city,
    region,
    timeZone: trimmed,
  };
}

export function formatIanaLocationLabel(timeZone: string): string {
  const parsed = parseIanaTimeZone(timeZone);
  if (parsed.region.length === 0 || parsed.region === parsed.city) {
    return parsed.city;
  }
  return `${parsed.city}, ${parsed.region}`;
}

export function createCityFromIanaTimeZone(timeZone: string): CityDefinition {
  const parsed = parseIanaTimeZone(timeZone);
  const slug = parsed.timeZone
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    id: `iana-${slug || 'utc'}`,
    city: parsed.city,
    country: parsed.region || 'UTC',
    timeZone: parsed.timeZone,
  };
}

export function normalizeCityDefinition(city: CityDefinition): CityDefinition {
  const trimmedTimeZone = city.timeZone.trim();
  const parsed = parseIanaTimeZone(trimmedTimeZone);
  return {
    id: city.id.trim(),
    city: city.city.trim() || parsed.city,
    country: city.country.trim() || parsed.region,
    timeZone: trimmedTimeZone,
    ...(city.isPopular !== undefined ? { isPopular: city.isPopular } : {}),
  };
}

export function deduplicateCities(
  cities: readonly CityDefinition[],
): readonly CityDefinition[] {
  const seenIds = new Set<string>();
  const seenNameZone = new Set<string>();
  const result: CityDefinition[] = [];

  for (const rawCity of cities) {
    const normalized = normalizeCityDefinition(rawCity);
    if (normalized.id.length === 0 || normalized.timeZone.length === 0) {
      continue;
    }
    const nameZoneKey = `${normalized.city.toLowerCase()}|${normalized.timeZone.toLowerCase()}`;
    if (seenIds.has(normalized.id) || seenNameZone.has(nameZoneKey)) {
      continue;
    }
    seenIds.add(normalized.id);
    seenNameZone.add(nameZoneKey);
    result.push(normalized);
  }

  return result;
}

export function filterCitiesByQuery(
  cities: readonly CityDefinition[],
  query: string,
): readonly CityDefinition[] {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) {
    return cities;
  }
  const underscoreVariant = normalized.replace(/\s+/g, '_');

  return cities.filter((city) => {
    const cityLower = city.city.toLowerCase();
    const countryLower = city.country.toLowerCase();
    const tzLower = city.timeZone.toLowerCase();
    return (
      cityLower.includes(normalized) ||
      countryLower.includes(normalized) ||
      tzLower.includes(normalized) ||
      tzLower.includes(underscoreVariant)
    );
  });
}
