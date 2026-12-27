export {
  err,
  isErr,
  isOk,
  mapResult,
  ok,
  type Result,
  type ValidationError,
} from './result';
export {
  SCHEMA_VERSION,
  type SchemaVersion,
  type VersionedEnvelope,
} from './schema';
export {
  clampInteger,
  padTwoDigits,
  splitDurationMs,
  type DurationMs,
  type DurationParts,
  type TimeProvider,
  type TimestampMs,
} from './time';
export {
  DOCK_POSITIONS,
  PANEL_IDS,
  TAB_IDS,
  isDockPosition,
  isPanelId,
  isTabId,
  type DockPosition,
  type PanelId,
  type TabId,
} from './navigation';
