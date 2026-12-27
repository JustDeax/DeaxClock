export const TAB_IDS = [
  'world-clock',
  'timer',
  'pomodoro',
  'stopwatch',
  'alarm',
] as const;

export type TabId = (typeof TAB_IDS)[number];

export const PANEL_IDS = ['settings', 'statistics', 'backup'] as const;

export type PanelId = (typeof PANEL_IDS)[number];

export const DOCK_POSITIONS = ['bottom', 'left', 'right', 'top'] as const;

export type DockPosition = (typeof DOCK_POSITIONS)[number];

export function isTabId(value: unknown): value is TabId {
  return typeof value === 'string' && (TAB_IDS as readonly string[]).includes(value);
}

export function isPanelId(value: unknown): value is PanelId {
  return typeof value === 'string' && (PANEL_IDS as readonly string[]).includes(value);
}

export function isDockPosition(value: unknown): value is DockPosition {
  return typeof value === 'string' && (DOCK_POSITIONS as readonly string[]).includes(value);
}
