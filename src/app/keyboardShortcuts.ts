import { TAB_IDS, type PanelId, type TabId } from '../application';

export interface ShortcutEventInput {
  readonly key: string;
  readonly code: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly repeat: boolean;
  readonly defaultPrevented: boolean;
}

export interface ShortcutTargetContext {
  readonly isEditable: boolean;
  readonly isInsideDragHandle: boolean;
  readonly isInsideSpinbutton: boolean;
  readonly isLinkOrSwitch: boolean;
  readonly isNonTransportEnterTarget: boolean;
  readonly hasOpenModal: boolean;
  readonly hasActiveAlert: boolean;
}

export interface StageShortcutHandlers {
  readonly activeTab: TabId;
  readonly setActiveTab: (tab: TabId) => void;
  readonly closePanel: () => void;
  readonly togglePanel: (panel: PanelId) => void;
  readonly timer: {
    readonly toggleStartPause: () => void;
    readonly reset: () => void;
  };
  readonly pomodoro: {
    readonly toggleStartPause: () => void;
    readonly resetPhase: () => void;
    readonly nextPhase: () => void;
  };
  readonly stopwatch: {
    readonly toggleStartPause: () => void;
    readonly reset: () => void;
    readonly lap: () => void;
  };
}

export function stepCyclic<T>(
  items: readonly T[],
  current: T,
  delta: -1 | 1,
): T {
  const length = items.length;
  if (length === 0) {
    return current;
  }

  const index = items.indexOf(current);
  if (index === -1) {
    return items[0] ?? current;
  }

  const nextIndex = (index + delta + length) % length;
  return items[nextIndex] ?? current;
}

function resolveAltDigitIndex(event: ShortcutEventInput): number | null {
  if (event.key.length === 1 && event.key >= '1' && event.key <= '5') {
    return Number(event.key) - 1;
  }

  switch (event.code) {
    case 'Digit1':
      return 0;
    case 'Digit2':
      return 1;
    case 'Digit3':
      return 2;
    case 'Digit4':
      return 3;
    case 'Digit5':
      return 4;
    default:
      return null;
  }
}

export function dispatchStageKeyboardShortcut(
  event: ShortcutEventInput,
  context: ShortcutTargetContext,
  handlers: StageShortcutHandlers,
): boolean {
  if (event.defaultPrevented || context.isEditable || context.hasActiveAlert) {
    return false;
  }

  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    const tabIndex = resolveAltDigitIndex(event);
    if (tabIndex !== null) {
      const targetTab = TAB_IDS[tabIndex];
      if (targetTab !== undefined) {
        handlers.closePanel();
        handlers.setActiveTab(targetTab);
        return true;
      }
      return false;
    }

    if (event.key === ',' || event.code === 'Comma') {
      handlers.togglePanel('settings');
      return true;
    }

    return false;
  }

  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    context.hasOpenModal
  ) {
    return false;
  }

  if (
    event.key === 'ArrowLeft' ||
    event.key === 'ArrowRight' ||
    event.key === 'ArrowUp' ||
    event.key === 'ArrowDown'
  ) {
    if (context.isInsideDragHandle) {
      return false;
    }

    if (
      (event.key === 'ArrowUp' || event.key === 'ArrowDown') &&
      context.isInsideSpinbutton
    ) {
      return false;
    }

    const delta: -1 | 1 =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    handlers.setActiveTab(stepCyclic(TAB_IDS, handlers.activeTab, delta));
    return true;
  }

  if (event.repeat) {
    return false;
  }

  const { activeTab } = handlers;
  if (
    activeTab !== 'timer' &&
    activeTab !== 'pomodoro' &&
    activeTab !== 'stopwatch'
  ) {
    return false;
  }

  if (event.code === 'Space' || event.key === ' ') {
    if (context.isLinkOrSwitch) {
      return false;
    }

    switch (activeTab) {
      case 'timer':
        handlers.timer.toggleStartPause();
        return true;
      case 'pomodoro':
        handlers.pomodoro.toggleStartPause();
        return true;
      case 'stopwatch':
        handlers.stopwatch.toggleStartPause();
        return true;
    }
  }

  if (event.key === 'Backspace') {
    switch (activeTab) {
      case 'timer':
        handlers.timer.reset();
        return true;
      case 'pomodoro':
        handlers.pomodoro.resetPhase();
        return true;
      case 'stopwatch':
        handlers.stopwatch.reset();
        return true;
    }
  }

  if (event.key === 'Enter') {
    if (context.isNonTransportEnterTarget) {
      return false;
    }

    if (activeTab === 'stopwatch') {
      handlers.stopwatch.lap();
      return true;
    }

    if (activeTab === 'pomodoro') {
      handlers.pomodoro.nextPhase();
      return true;
    }
  }

  return false;
}
