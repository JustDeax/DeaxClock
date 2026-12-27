import { err, ok, type Result, type ValidationError } from './result';
import { SCHEMA_VERSION, type VersionedEnvelope } from './schema';

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    Number.isFinite(value) &&
    value >= 0
  );
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function parseJsonSafe(jsonText: string): Result<unknown, ValidationError> {
  if (typeof jsonText !== 'string' || jsonText.trim().length === 0) {
    return err({
      code: 'EMPTY_JSON',
      message: 'JSON input must be a non-empty string.',
    });
  }

  try {
    const parsed: unknown = JSON.parse(jsonText);
    return ok(parsed);
  } catch (parseError: unknown) {
    return err({
      code: 'INVALID_JSON',
      message:
        parseError instanceof Error
          ? `Malformed JSON: ${parseError.message}`
          : 'Malformed JSON input.',
    });
  }
}

export function validateVersionedEnvelope<TPayload>(
  raw: unknown,
  validateData: (data: unknown) => Result<TPayload, ValidationError>,
): Result<VersionedEnvelope<TPayload>, ValidationError> {
  if (!isPlainObject(raw)) {
    return err({
      code: 'INVALID_ENVELOPE',
      message: 'Versioned payload must be an object.',
    });
  }

  if (raw['schemaVersion'] !== SCHEMA_VERSION) {
    return err({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Expected schemaVersion ${SCHEMA_VERSION}, received ${String(raw['schemaVersion'])}.`,
      field: 'schemaVersion',
    });
  }

  const dataResult = validateData(raw['data']);
  if (!dataResult.ok) {
    return err({
      code: dataResult.error.code,
      message: dataResult.error.message,
      field:
        dataResult.error.field !== undefined
          ? `data.${dataResult.error.field}`
          : 'data',
    });
  }

  return ok({
    schemaVersion: SCHEMA_VERSION,
    data: dataResult.value,
  });
}
