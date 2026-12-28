import type { CityDefinition } from '../../domain';

export type CitySearchSource = 'online' | 'offline';

export interface CitySearchOptions {
  readonly language?: string;
  readonly signal?: AbortSignal;
}

export interface CitySearchResponse {
  readonly items: readonly CityDefinition[];
  readonly source: CitySearchSource;
  readonly errorMessage?: string;
}

export interface CitySearchPort {
  searchCities(
    query: string,
    options?: CitySearchOptions,
  ): Promise<CitySearchResponse>;
  listFallbackTimeZones(query: string): readonly CityDefinition[];
}
