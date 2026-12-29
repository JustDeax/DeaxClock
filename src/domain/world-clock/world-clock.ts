import {
  SCHEMA_VERSION,
  err,
  isNonEmptyString,
  isNonNegativeInteger,
  isPlainObject,
  ok,
  padTwoDigits,
  type Result,
  type SchemaVersion,
  type TimestampMs,
  type ValidationError,
} from '../shared';
import type { AppLocale } from '../settings/theme';
import type { CityDefinition, WorldClockItem } from './types';

export const CURRENT_CLOCK_ID = 'current-local' as const;

export interface WorldClockState {
  readonly schemaVersion: SchemaVersion;
  readonly items: readonly WorldClockItem[];
}

export interface WorldClockSnapshot {
  readonly item: WorldClockItem;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly formattedTime: string;
  readonly formattedSeconds: string;
  readonly formattedDate: string;
  readonly utcOffsetMinutes: number;
  readonly utcOffsetLabel: string;
  readonly dayDifference: -1 | 0 | 1;
}

export type WorldClockAction =
  | { readonly type: 'ADD_CITY'; readonly city: CityDefinition }
  | { readonly type: 'REMOVE_CLOCK'; readonly id: string; readonly allowRemoveCurrent?: boolean }
  | { readonly type: 'REORDER_CLOCKS'; readonly orderedIds: readonly string[] }
  | { readonly type: 'SYNC_LOCAL_TIMEZONE'; readonly timeZone: string }
  | { readonly type: 'RESTORE'; readonly state: WorldClockState };

const MAX_CACHE_ENTRIES = 128;

const validTimeZoneCache = new Map<string, boolean>();
const zonedPartsFormatterCache = new Map<string, Intl.DateTimeFormat>();
const localizedDateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function setBoundedCache<TValue>(
  cache: Map<string, TValue>,
  key: string,
  value: TValue,
): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!isNonEmptyString(timeZone)) {
    return false;
  }
  const cached = validTimeZoneCache.get(timeZone);
  if (cached !== undefined) {
    return cached;
  }
  let valid = false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    valid = true;
  } catch (error: unknown) {
    void error;
    valid = false;
  }
  setBoundedCache(validTimeZoneCache, timeZone, valid);
  return valid;
}

function getZonedPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = zonedPartsFormatterCache.get(timeZone);
  if (cached !== undefined) {
    return cached;
  }
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  setBoundedCache(zonedPartsFormatterCache, timeZone, formatter);
  return formatter;
}

function getLocalizedDateFormatter(
  locale: AppLocale,
  timeZone: string,
): Intl.DateTimeFormat {
  const cacheKey = `${locale}|${timeZone}`;
  const cached = localizedDateFormatterCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const formatter = new Intl.DateTimeFormat(intlLocale, {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  setBoundedCache(localizedDateFormatterCache, cacheKey, formatter);
  return formatter;
}

interface ZonedParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

function extractZonedParts(date: Date, timeZone: string): ZonedParts {
  const safeTimeZone = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const parts = getZonedPartsFormatter(safeTimeZone).formatToParts(date);

  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part === undefined) {
      continue;
    }
    switch (part.type) {
      case 'year':
        year = Number(part.value);
        break;
      case 'month':
        month = Number(part.value);
        break;
      case 'day':
        day = Number(part.value);
        break;
      case 'hour':
        hour = Number(part.value);
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'second':
        second = Number(part.value);
        break;
      default:
        break;
    }
  }

  return {
    year,
    month,
    day,
    hour: hour === 24 ? 0 : hour,
    minute,
    second,
  };
}

function formatLocalizedDate(
  date: Date,
  timeZone: string,
  locale: AppLocale,
): string {
  const safeTimeZone = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  const formatted = getLocalizedDateFormatter(locale, safeTimeZone).format(date);

  if (formatted.length === 0) {
    return formatted;
  }
  return formatted.charAt(0).toLocaleUpperCase(intlLocale) + formatted.slice(1);
}

function computeUtcOffsetMinutesFromParts(
  parts: ZonedParts,
  nowMs: TimestampMs,
): number {
  const asUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncatedNowMs = Math.floor(nowMs / 1000) * 1000;
  return Math.round((asUtcMs - truncatedNowMs) / 60_000);
}

export function getUtcOffsetMinutes(
  timeZone: string,
  nowMs: TimestampMs,
): number {
  const parts = extractZonedParts(new Date(nowMs), timeZone);
  return computeUtcOffsetMinutesFromParts(parts, nowMs);
}

export function formatUtcOffset(offsetMinutes: number): string {
  if (offsetMinutes === 0) {
    return 'UTC+0';
  }
  const sign = offsetMinutes > 0 ? '+' : '-';
  const absMinutes = Math.abs(offsetMinutes);
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  if (minutes === 0) {
    return `UTC${sign}${hours}`;
  }
  return `UTC${sign}${hours}:${padTwoDigits(minutes)}`;
}

function computeDayDifference(
  target: ZonedParts,
  reference: ZonedParts,
): -1 | 0 | 1 {
  const targetDayUtc = Date.UTC(target.year, target.month - 1, target.day);
  const referenceDayUtc = Date.UTC(
    reference.year,
    reference.month - 1,
    reference.day,
  );
  if (targetDayUtc > referenceDayUtc) {
    return 1;
  }
  if (targetDayUtc < referenceDayUtc) {
    return -1;
  }
  return 0;
}

function buildWorldClockSnapshot(
  item: WorldClockItem,
  date: Date,
  nowMs: TimestampMs,
  safeLocalTimeZone: string,
  localParts: ZonedParts,
  locale: AppLocale,
): WorldClockSnapshot {
  const effectiveTimeZone = item.isCurrentLocal
    ? safeLocalTimeZone
    : isValidTimeZone(item.timeZone)
      ? item.timeZone
      : 'UTC';
  const targetParts =
    effectiveTimeZone === safeLocalTimeZone
      ? localParts
      : extractZonedParts(date, effectiveTimeZone);
  const utcOffsetMinutes = computeUtcOffsetMinutesFromParts(targetParts, nowMs);

  return {
    item,
    hours: targetParts.hour,
    minutes: targetParts.minute,
    seconds: targetParts.second,
    formattedTime: `${padTwoDigits(targetParts.hour)}:${padTwoDigits(targetParts.minute)}`,
    formattedSeconds: padTwoDigits(targetParts.second),
    formattedDate: formatLocalizedDate(date, effectiveTimeZone, locale),
    utcOffsetMinutes,
    utcOffsetLabel: formatUtcOffset(utcOffsetMinutes),
    dayDifference: computeDayDifference(targetParts, localParts),
  };
}

export function getWorldClockSnapshot(
  item: WorldClockItem,
  nowMs: TimestampMs,
  localTimeZone: string,
  locale: AppLocale = 'en',
): WorldClockSnapshot {
  const date = new Date(nowMs);
  const safeLocalTimeZone = isValidTimeZone(localTimeZone)
    ? localTimeZone
    : 'UTC';
  const localParts = extractZonedParts(date, safeLocalTimeZone);
  return buildWorldClockSnapshot(
    item,
    date,
    nowMs,
    safeLocalTimeZone,
    localParts,
    locale,
  );
}

export function getWorldClockSnapshots(
  items: readonly WorldClockItem[],
  nowMs: TimestampMs,
  localTimeZone: string,
  locale: AppLocale = 'en',
): readonly WorldClockSnapshot[] {
  if (items.length === 0) {
    return [];
  }
  const date = new Date(nowMs);
  const safeLocalTimeZone = isValidTimeZone(localTimeZone)
    ? localTimeZone
    : 'UTC';
  const localParts = extractZonedParts(date, safeLocalTimeZone);
  return items.map((item) =>
    buildWorldClockSnapshot(
      item,
      date,
      nowMs,
      safeLocalTimeZone,
      localParts,
      locale,
    ),
  );
}

function normalizeOrder(items: readonly WorldClockItem[]): readonly WorldClockItem[] {
  return items.map((item, index) =>
    item.order === index ? item : { ...item, order: index },
  );
}

export function createInitialWorldClockState(
  localTimeZone: string,
): WorldClockState {
  const safeLocalTz = isValidTimeZone(localTimeZone) ? localTimeZone : 'UTC';

  const items: WorldClockItem[] = [
    {
      id: CURRENT_CLOCK_ID,
      cityId: null,
      label: 'Current',
      country: '',
      timeZone: safeLocalTz,
      isCurrentLocal: true,
      order: 0,
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    items,
  };
}

export function reduceWorldClock(
  state: WorldClockState,
  action: WorldClockAction,
): WorldClockState {
  switch (action.type) {
    case 'ADD_CITY': {
      const normalizedCityName = action.city.city.trim().toLowerCase();
      const alreadyExists = state.items.some(
        (item) =>
          !item.isCurrentLocal &&
          (item.cityId === action.city.id ||
            (item.label.trim().toLowerCase() === normalizedCityName &&
              item.timeZone === action.city.timeZone)),
      );
      if (alreadyExists) {
        return state;
      }
      const nextItem: WorldClockItem = {
        id: `city-${action.city.id}`,
        cityId: action.city.id,
        label: action.city.city.trim(),
        country: action.city.country.trim(),
        timeZone: action.city.timeZone.trim(),
        isCurrentLocal: false,
        order: state.items.length,
      };
      return {
        ...state,
        items: normalizeOrder([...state.items, nextItem]),
      };
    }

    case 'REMOVE_CLOCK': {
      const filtered = state.items.filter((item) => {
        if (item.id !== action.id) {
          return true;
        }
        return item.isCurrentLocal && action.allowRemoveCurrent !== true;
      });
      if (filtered.length === state.items.length) {
        return state;
      }
      return {
        ...state,
        items: normalizeOrder(filtered),
      };
    }

    case 'REORDER_CLOCKS': {
      const pinnedLocal: WorldClockItem[] = [];
      const movableById = new Map<string, WorldClockItem>();

      for (const item of state.items) {
        if (item.isCurrentLocal || item.id === CURRENT_CLOCK_ID) {
          pinnedLocal.push(item);
        } else {
          movableById.set(item.id, item);
        }
      }

      const reorderedMovable: WorldClockItem[] = [];
      for (const id of action.orderedIds) {
        const found = movableById.get(id);
        if (found !== undefined) {
          reorderedMovable.push(found);
          movableById.delete(id);
        }
      }
      for (const remaining of movableById.values()) {
        reorderedMovable.push(remaining);
      }

      const nextRaw = [...pinnedLocal, ...reorderedMovable];
      const unchanged =
        nextRaw.length === state.items.length &&
        nextRaw.every((item, idx) => item.id === state.items[idx]?.id);
      if (unchanged) {
        return state;
      }

      return {
        ...state,
        items: normalizeOrder(nextRaw),
      };
    }

    case 'SYNC_LOCAL_TIMEZONE': {
      if (!isValidTimeZone(action.timeZone)) {
        return state;
      }
      let changed = false;
      const nextItems = state.items.map((item) => {
        if (item.isCurrentLocal && item.timeZone !== action.timeZone) {
          changed = true;
          return { ...item, timeZone: action.timeZone };
        }
        return item;
      });
      return changed ? { ...state, items: nextItems } : state;
    }

    case 'RESTORE': {
      return {
        schemaVersion: SCHEMA_VERSION,
        items: normalizeOrder(action.state.items),
      };
    }
  }
}

export function validateWorldClockItem(
  raw: unknown,
): Result<WorldClockItem, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_ITEM',
      message: 'World clock item must be an object.',
    });
  }

  const id = raw['id'];
  const cityId = raw['cityId'];
  const label = raw['label'];
  const country = raw['country'];
  const timeZone = raw['timeZone'];
  const isCurrentLocal = raw['isCurrentLocal'];
  const order = raw['order'];

  if (!isNonEmptyString(id)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_ID',
      message: 'World clock id must be a non-empty string.',
      field: 'id',
    });
  }
  if (cityId !== null && !isNonEmptyString(cityId)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_CITY_ID',
      message: 'World clock cityId must be null or a non-empty string.',
      field: 'cityId',
    });
  }
  if (!isNonEmptyString(label)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_LABEL',
      message: 'World clock label must be a non-empty string.',
      field: 'label',
    });
  }
  if (typeof country !== 'string') {
    return err({
      code: 'INVALID_WORLD_CLOCK_COUNTRY',
      message: 'World clock country must be a string.',
      field: 'country',
    });
  }
  if (typeof timeZone !== 'string' || !isValidTimeZone(timeZone)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_TIMEZONE',
      message: `Invalid IANA timezone: ${String(timeZone)}`,
      field: 'timeZone',
    });
  }
  if (typeof isCurrentLocal !== 'boolean') {
    return err({
      code: 'INVALID_WORLD_CLOCK_FLAG',
      message: 'World clock isCurrentLocal must be a boolean.',
      field: 'isCurrentLocal',
    });
  }
  if (!isNonNegativeInteger(order)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_ORDER',
      message: 'World clock order must be a non-negative integer.',
      field: 'order',
    });
  }

  return ok({
    id,
    cityId,
    label,
    country,
    timeZone,
    isCurrentLocal,
    order,
  });
}

export function validateWorldClockState(
  raw: unknown,
): Result<WorldClockState, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_STATE',
      message: 'World clock state must be an object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported world clock schemaVersion: ${String(raw['schemaVersion'])}`,
      field: 'schemaVersion',
    });
  }

  const rawItems = raw['items'];
  if (!Array.isArray(rawItems)) {
    return err({
      code: 'INVALID_WORLD_CLOCK_ITEMS',
      message: 'World clock items must be an array.',
      field: 'items',
    });
  }

  const items: WorldClockItem[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const itemResult = validateWorldClockItem(rawItems[i]);
    if (!itemResult.ok) {
      return err({
        code: itemResult.error.code,
        message: itemResult.error.message,
        field: `items[${i}]`,
      });
    }
    items.push(itemResult.value);
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    items: normalizeOrder(items),
  });
}
