import type { CityDefinition } from './types';

export const WORLD_CITIES: readonly CityDefinition[] = [
  // Popular cities
  { id: 'london', city: 'London', country: 'United Kingdom', timeZone: 'Europe/London', isPopular: true },
  { id: 'new-york', city: 'New York', country: 'United States', timeZone: 'America/New_York', isPopular: true },
  { id: 'tokyo', city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo', isPopular: true },
  { id: 'paris', city: 'Paris', country: 'France', timeZone: 'Europe/Paris', isPopular: true },
  { id: 'dubai', city: 'Dubai', country: 'United Arab Emirates', timeZone: 'Asia/Dubai', isPopular: true },
  { id: 'singapore', city: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore', isPopular: true },
  { id: 'sydney', city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney', isPopular: true },
  { id: 'los-angeles', city: 'Los Angeles', country: 'United States', timeZone: 'America/Los_Angeles', isPopular: true },
  { id: 'berlin', city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin', isPopular: true },
  { id: 'seoul', city: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul', isPopular: true },

  // Global cities
  { id: 'amsterdam', city: 'Amsterdam', country: 'Netherlands', timeZone: 'Europe/Amsterdam', isPopular: false },
  { id: 'athens', city: 'Athens', country: 'Greece', timeZone: 'Europe/Athens', isPopular: false },
  { id: 'auckland', city: 'Auckland', country: 'New Zealand', timeZone: 'Pacific/Auckland', isPopular: false },
  { id: 'bangkok', city: 'Bangkok', country: 'Thailand', timeZone: 'Asia/Bangkok', isPopular: false },
  { id: 'barcelona', city: 'Barcelona', country: 'Spain', timeZone: 'Europe/Madrid', isPopular: false },
  { id: 'beijing', city: 'Beijing', country: 'China', timeZone: 'Asia/Shanghai', isPopular: false },
  { id: 'bogota', city: 'Bogota', country: 'Colombia', timeZone: 'America/Bogota', isPopular: false },
  { id: 'buenos-aires', city: 'Buenos Aires', country: 'Argentina', timeZone: 'America/Argentina/Buenos_Aires', isPopular: false },
  { id: 'cairo', city: 'Cairo', country: 'Egypt', timeZone: 'Africa/Cairo', isPopular: false },
  { id: 'chicago', city: 'Chicago', country: 'United States', timeZone: 'America/Chicago', isPopular: false },
  { id: 'delhi', city: 'New Delhi', country: 'India', timeZone: 'Asia/Kolkata', isPopular: false },
  { id: 'denver', city: 'Denver', country: 'United States', timeZone: 'America/Denver', isPopular: false },
  { id: 'helsinki', city: 'Helsinki', country: 'Finland', timeZone: 'Europe/Helsinki', isPopular: false },
  { id: 'hong-kong', city: 'Hong Kong', country: 'China', timeZone: 'Asia/Hong_Kong', isPopular: false },
  { id: 'honolulu', city: 'Honolulu', country: 'United States', timeZone: 'Pacific/Honolulu', isPopular: false },
  { id: 'istanbul', city: 'Istanbul', country: 'Turkey', timeZone: 'Europe/Istanbul', isPopular: false },
  { id: 'jakarta', city: 'Jakarta', country: 'Indonesia', timeZone: 'Asia/Jakarta', isPopular: false },
  { id: 'johannesburg', city: 'Johannesburg', country: 'South Africa', timeZone: 'Africa/Johannesburg', isPopular: false },
  { id: 'kathmandu', city: 'Kathmandu', country: 'Nepal', timeZone: 'Asia/Kathmandu', isPopular: false },
  { id: 'kyiv', city: 'Kyiv', country: 'Ukraine', timeZone: 'Europe/Kyiv', isPopular: false },
  { id: 'lagos', city: 'Lagos', country: 'Nigeria', timeZone: 'Africa/Lagos', isPopular: false },
  { id: 'lisbon', city: 'Lisbon', country: 'Portugal', timeZone: 'Europe/Lisbon', isPopular: false },
  { id: 'mexico-city', city: 'Mexico City', country: 'Mexico', timeZone: 'America/Mexico_City', isPopular: false },
  { id: 'moscow', city: 'Moscow', country: 'Russia', timeZone: 'Europe/Moscow', isPopular: false },
  { id: 'nairobi', city: 'Nairobi', country: 'Kenya', timeZone: 'Africa/Nairobi', isPopular: false },
  { id: 'reykjavik', city: 'Reykjavik', country: 'Iceland', timeZone: 'Atlantic/Reykjavik', isPopular: false },
  { id: 'rome', city: 'Rome', country: 'Italy', timeZone: 'Europe/Rome', isPopular: false },
  { id: 'sao-paulo', city: 'Sao Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo', isPopular: false },
  { id: 'stockholm', city: 'Stockholm', country: 'Sweden', timeZone: 'Europe/Stockholm', isPopular: false },
  { id: 'taipei', city: 'Taipei', country: 'Taiwan', timeZone: 'Asia/Taipei', isPopular: false },
  { id: 'tashkent', city: 'Tashkent', country: 'Uzbekistan', timeZone: 'Asia/Tashkent', isPopular: false },
  { id: 'toronto', city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto', isPopular: false },
  { id: 'vancouver', city: 'Vancouver', country: 'Canada', timeZone: 'America/Vancouver', isPopular: false },
  { id: 'warsaw', city: 'Warsaw', country: 'Poland', timeZone: 'Europe/Warsaw', isPopular: false },
  { id: 'zurich', city: 'Zurich', country: 'Switzerland', timeZone: 'Europe/Zurich', isPopular: false },
];

export interface CitySearchResult {
  readonly popular: readonly CityDefinition[];
  readonly all: readonly CityDefinition[];
}

export function getPopularCities(): readonly CityDefinition[] {
  return WORLD_CITIES.filter((city) => city.isPopular);
}

export function getAllCitiesSorted(): readonly CityDefinition[] {
  return [...WORLD_CITIES].sort((a, b) => a.city.localeCompare(b.city));
}

export function findCityById(id: string): CityDefinition | undefined {
  return WORLD_CITIES.find((city) => city.id === id);
}

export function searchCities(query: string): CitySearchResult {
  const normalized = query.trim().toLowerCase();
  const matches = (city: CityDefinition): boolean => {
    if (normalized.length === 0) {
      return true;
    }
    return (
      city.city.toLowerCase().includes(normalized) ||
      city.country.toLowerCase().includes(normalized) ||
      city.timeZone.toLowerCase().includes(normalized)
    );
  };

  return {
    popular: WORLD_CITIES.filter((city) => city.isPopular && matches(city)),
    all: getAllCitiesSorted().filter(matches),
  };
}
