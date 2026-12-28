export interface CityDefinition {
  readonly id: string;
  readonly city: string;
  readonly country: string;
  readonly timeZone: string;
  readonly isPopular?: boolean;
}

export interface WorldClockItem {
  readonly id: string;
  readonly cityId: string | null;
  readonly label: string;
  readonly country: string;
  readonly timeZone: string;
  readonly isCurrentLocal: boolean;
  readonly order: number;
}
