export const SCHEMA_VERSION = 1 as const;

export type SchemaVersion = typeof SCHEMA_VERSION;

export interface VersionedEnvelope<TPayload> {
  readonly schemaVersion: SchemaVersion;
  readonly data: TPayload;
}
