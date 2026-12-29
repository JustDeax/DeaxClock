import { err, ok, type Result, type ValidationError } from './result';

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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
