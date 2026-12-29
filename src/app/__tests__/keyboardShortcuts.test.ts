import { describe, expect, it, vi } from 'vitest';
import { TAB_IDS, type PanelId, type TabId } from '../../application';
import {
  SETTINGS_TAB_IDS,
  resolveNextSettingsTab,
  type SettingsTabId,
} from '../../features/settings/SettingsWindow';
import {
  dispatchStageKeyboardShortcut,
  stepCyclic,
  type ShortcutEventInput,
  type ShortcutTargetContext,
  type StageShortcutHandlers,
} from '../keyboardShortcuts';

function createEvent(
  overrides: Partial<ShortcutEventInput> = {},
): ShortcutEventInput {
  return {
    key: '',
    code: '',
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    repeat: false,
    defaultPrevented: false,
    ...overrides,
  };
}

function createContext(
  overrides: Partial<ShortcutTargetContext> = {},
): ShortcutTargetContext {
  return {
    isEditable: false,
    isInsideDragHandle: false,
    isInsideSpinbutton: false,
    isLinkOrSwitch: false,
    isNonTransportEnterTarget: false,
    hasOpenModal: false,
    hasActiveAlert: false,
    ...overrides,
  };
}

interface MockHandlersBundle {
  readonly handlers: StageShortcutHandlers;
  readonly spies: {
    readonly setActiveTab: ReturnType<typeof vi.fn<(tab: TabId) => void>>;
    readonly closePanel: ReturnType<typeof vi.fn<() => void>>;
    readonly togglePanel: ReturnType<typeof vi.fn<(panel: PanelId) => void>>;
    readonly timerToggle: ReturnType<typeof vi.fn<() => void>>;
    readonly timerReset: ReturnType<typeof vi.fn<() => void>>;
    readonly pomodoroToggle: ReturnType<typeof vi.fn<() => void>>;
    readonly pomodoroResetPhase: ReturnType<typeof vi.fn<() => void>>;
    readonly pomodoroNextPhase: ReturnType<typeof vi.fn<() => void>>;
    readonly stopwatchToggle: ReturnType<typeof vi.fn<() => void>>;
    readonly stopwatchReset: ReturnType<typeof vi.fn<() => void>>;
    readonly stopwatchLap: ReturnType<typeof vi.fn<() => void>>;
  };
}

function createHandlers(activeTab: TabId): MockHandlersBundle {
  const spies = {
    setActiveTab: vi.fn<(tab: TabId) => void>(),
    closePanel: vi.fn<() => void>(),
    togglePanel: vi.fn<(panel: PanelId) => void>(),
    timerToggle: vi.fn<() => void>(),
    timerReset: vi.fn<() => void>(),
    pomodoroToggle: vi.fn<() => void>(),
    pomodoroResetPhase: vi.fn<() => void>(),
    pomodoroNextPhase: vi.fn<() => void>(),
    stopwatchToggle: vi.fn<() => void>(),
    stopwatchReset: vi.fn<() => void>(),
    stopwatchLap: vi.fn<() => void>(),
  };

  return {
    handlers: {
      activeTab,
      setActiveTab: spies.setActiveTab,
      closePanel: spies.closePanel,
      togglePanel: spies.togglePanel,
      timer: {
        toggleStartPause: spies.timerToggle,
        reset: spies.timerReset,
      },
      pomodoro: {
        toggleStartPause: spies.pomodoroToggle,
        resetPhase: spies.pomodoroResetPhase,
        nextPhase: spies.pomodoroNextPhase,
      },
      stopwatch: {
        toggleStartPause: spies.stopwatchToggle,
        reset: spies.stopwatchReset,
        lap: spies.stopwatchLap,
      },
    },
    spies,
  };
}

describe('stepCyclic', () => {
  it('wraps around in both directions', () => {
    expect(stepCyclic(['a', 'b', 'c'], 'a', 1)).toBe('b');
    expect(stepCyclic(['a', 'b', 'c'], 'c', 1)).toBe('a');
    expect(stepCyclic(['a', 'b', 'c'], 'a', -1)).toBe('c');
    expect(stepCyclic(['a', 'b', 'c'], 'b', -1)).toBe('a');
  });
});

describe('section arrow navigation', () => {
  it('cycles forward across all 5 TAB_IDS on ArrowRight and ArrowDown including wrap-around', () => {
    const forwardExpected: readonly [TabId, TabId][] = [
      ['world-clock', 'timer'],
      ['timer', 'pomodoro'],
      ['pomodoro', 'stopwatch'],
      ['stopwatch', 'alarm'],
      ['alarm', 'world-clock'],
    ];

    for (const key of ['ArrowRight', 'ArrowDown'] as const) {
      for (const [current, expected] of forwardExpected) {
        const { handlers, spies } = createHandlers(current);
        const handled = dispatchStageKeyboardShortcut(
          createEvent({ key, code: key }),
          createContext(),
          handlers,
        );
        expect(handled).toBe(true);
        expect(spies.setActiveTab).toHaveBeenCalledExactlyOnceWith(expected);
      }
    }
  });

  it('cycles backward across all 5 TAB_IDS on ArrowLeft and ArrowUp including wrap-around', () => {
    const backwardExpected: readonly [TabId, TabId][] = [
      ['world-clock', 'alarm'],
      ['alarm', 'stopwatch'],
      ['stopwatch', 'pomodoro'],
      ['pomodoro', 'timer'],
      ['timer', 'world-clock'],
    ];

    for (const key of ['ArrowLeft', 'ArrowUp'] as const) {
      for (const [current, expected] of backwardExpected) {
        const { handlers, spies } = createHandlers(current);
        const handled = dispatchStageKeyboardShortcut(
          createEvent({ key, code: key }),
          createContext(),
          handlers,
        );
        expect(handled).toBe(true);
        expect(spies.setActiveTab).toHaveBeenCalledExactlyOnceWith(expected);
      }
    }
  });
});

describe('SettingsWindow cyclic tab navigation', () => {
  it('cycles forward and backward across all 5 settings tabs', () => {
    expect(SETTINGS_TAB_IDS).toEqual([
      'appearance',
      'general',
      'sound',
      'hotkeys',
      'about',
    ]);

    const forward: readonly [SettingsTabId, SettingsTabId][] = [
      ['appearance', 'general'],
      ['general', 'sound'],
      ['sound', 'hotkeys'],
      ['hotkeys', 'about'],
      ['about', 'appearance'],
    ];

    for (const key of ['ArrowRight', 'ArrowDown'] as const) {
      for (const [current, expected] of forward) {
        expect(resolveNextSettingsTab(current, key)).toBe(expected);
      }
    }

    const backward: readonly [SettingsTabId, SettingsTabId][] = [
      ['appearance', 'about'],
      ['about', 'hotkeys'],
      ['hotkeys', 'sound'],
      ['sound', 'general'],
      ['general', 'appearance'],
    ];

    for (const key of ['ArrowLeft', 'ArrowUp'] as const) {
      for (const [current, expected] of backward) {
        expect(resolveNextSettingsTab(current, key)).toBe(expected);
      }
    }

    expect(resolveNextSettingsTab('appearance', 'Enter')).toBeNull();
    expect(resolveNextSettingsTab('hotkeys', 'Space')).toBeNull();
  });
});

describe('playback shortcuts (Space, Backspace, Enter)', () => {
  it('toggles start/pause with Space on timer, pomodoro, and stopwatch only', () => {
    const timer = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: ' ', code: 'Space' }),
        createContext(),
        timer.handlers,
      ),
    ).toBe(true);
    expect(timer.spies.timerToggle).toHaveBeenCalledTimes(1);

    const pomodoro = createHandlers('pomodoro');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: ' ', code: 'Space' }),
        createContext(),
        pomodoro.handlers,
      ),
    ).toBe(true);
    expect(pomodoro.spies.pomodoroToggle).toHaveBeenCalledTimes(1);

    const stopwatch = createHandlers('stopwatch');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: ' ', code: 'Space' }),
        createContext(),
        stopwatch.handlers,
      ),
    ).toBe(true);
    expect(stopwatch.spies.stopwatchToggle).toHaveBeenCalledTimes(1);

    for (const tab of ['world-clock', 'alarm'] as const) {
      const other = createHandlers(tab);
      expect(
        dispatchStageKeyboardShortcut(
          createEvent({ key: ' ', code: 'Space' }),
          createContext(),
          other.handlers,
        ),
      ).toBe(false);
      expect(other.spies.timerToggle).not.toHaveBeenCalled();
      expect(other.spies.pomodoroToggle).not.toHaveBeenCalled();
      expect(other.spies.stopwatchToggle).not.toHaveBeenCalled();
    }
  });

  it('resets with Backspace on timer, pomodoro, and stopwatch only', () => {
    const timer = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Backspace', code: 'Backspace' }),
        createContext(),
        timer.handlers,
      ),
    ).toBe(true);
    expect(timer.spies.timerReset).toHaveBeenCalledTimes(1);

    const pomodoro = createHandlers('pomodoro');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Backspace', code: 'Backspace' }),
        createContext(),
        pomodoro.handlers,
      ),
    ).toBe(true);
    expect(pomodoro.spies.pomodoroResetPhase).toHaveBeenCalledTimes(1);

    const stopwatch = createHandlers('stopwatch');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Backspace', code: 'Backspace' }),
        createContext(),
        stopwatch.handlers,
      ),
    ).toBe(true);
    expect(stopwatch.spies.stopwatchReset).toHaveBeenCalledTimes(1);

    for (const tab of ['world-clock', 'alarm'] as const) {
      const other = createHandlers(tab);
      expect(
        dispatchStageKeyboardShortcut(
          createEvent({ key: 'Backspace', code: 'Backspace' }),
          createContext(),
          other.handlers,
        ),
      ).toBe(false);
    }
  });

  it('ignores repeated keydown events for Space, Backspace, and Enter', () => {
    const stopwatch = createHandlers('stopwatch');
    for (const ev of [
      createEvent({ key: ' ', code: 'Space', repeat: true }),
      createEvent({ key: 'Backspace', code: 'Backspace', repeat: true }),
      createEvent({ key: 'Enter', code: 'Enter', repeat: true }),
    ]) {
      expect(
        dispatchStageKeyboardShortcut(ev, createContext(), stopwatch.handlers),
      ).toBe(false);
    }
    expect(stopwatch.spies.stopwatchToggle).not.toHaveBeenCalled();
    expect(stopwatch.spies.stopwatchReset).not.toHaveBeenCalled();
    expect(stopwatch.spies.stopwatchLap).not.toHaveBeenCalled();
  });

  it('triggers stopwatch.lap() and pomodoro.nextPhase() on Enter, and ignores timer/non-transport targets', () => {
    const stopwatch = createHandlers('stopwatch');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Enter', code: 'Enter' }),
        createContext(),
        stopwatch.handlers,
      ),
    ).toBe(true);
    expect(stopwatch.spies.stopwatchLap).toHaveBeenCalledTimes(1);

    const pomodoro = createHandlers('pomodoro');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Enter', code: 'Enter' }),
        createContext(),
        pomodoro.handlers,
      ),
    ).toBe(true);
    expect(pomodoro.spies.pomodoroNextPhase).toHaveBeenCalledTimes(1);

    const timer = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Enter', code: 'Enter' }),
        createContext(),
        timer.handlers,
      ),
    ).toBe(false);
    expect(timer.spies.timerToggle).not.toHaveBeenCalled();
    expect(timer.spies.timerReset).not.toHaveBeenCalled();

    const blockedPomodoro = createHandlers('pomodoro');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Enter', code: 'Enter' }),
        createContext({ isNonTransportEnterTarget: true }),
        blockedPomodoro.handlers,
      ),
    ).toBe(false);
    expect(blockedPomodoro.spies.pomodoroNextPhase).not.toHaveBeenCalled();

    const blockedStopwatch = createHandlers('stopwatch');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'Enter', code: 'Enter' }),
        createContext({ isNonTransportEnterTarget: true }),
        blockedStopwatch.handlers,
      ),
    ).toBe(false);
    expect(blockedStopwatch.spies.stopwatchLap).not.toHaveBeenCalled();
  });
});

describe('guards and Alt global shortcuts', () => {
  it('blocks all stage shortcuts when editable, alert active, modal open, or defaultPrevented', () => {
    const cases: readonly Partial<ShortcutTargetContext>[] = [
      { isEditable: true },
      { hasOpenModal: true },
      { hasActiveAlert: true },
    ];

    for (const ctxOverride of cases) {
      const { handlers, spies } = createHandlers('stopwatch');
      expect(
        dispatchStageKeyboardShortcut(
          createEvent({ key: 'ArrowRight', code: 'ArrowRight' }),
          createContext(ctxOverride),
          handlers,
        ),
      ).toBe(false);
      expect(
        dispatchStageKeyboardShortcut(
          createEvent({ key: ' ', code: 'Space' }),
          createContext(ctxOverride),
          handlers,
        ),
      ).toBe(false);
      expect(
        dispatchStageKeyboardShortcut(
          createEvent({ key: 'Enter', code: 'Enter' }),
          createContext(ctxOverride),
          handlers,
        ),
      ).toBe(false);
      expect(spies.setActiveTab).not.toHaveBeenCalled();
      expect(spies.stopwatchToggle).not.toHaveBeenCalled();
      expect(spies.stopwatchLap).not.toHaveBeenCalled();
    }

    const prevented = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: ' ', code: 'Space', defaultPrevented: true }),
        createContext(),
        prevented.handlers,
      ),
    ).toBe(false);
    expect(prevented.spies.timerToggle).not.toHaveBeenCalled();
  });

  it('yields arrow keys inside DragHandle and up/down inside spinbutton', () => {
    const dragBundle = createHandlers('world-clock');
    for (const key of [
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
    ] as const) {
      expect(
        dispatchStageKeyboardShortcut(
          createEvent({ key, code: key }),
          createContext({ isInsideDragHandle: true }),
          dragBundle.handlers,
        ),
      ).toBe(false);
    }
    expect(dragBundle.spies.setActiveTab).not.toHaveBeenCalled();

    const spinBundle = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'ArrowUp', code: 'ArrowUp' }),
        createContext({ isInsideSpinbutton: true }),
        spinBundle.handlers,
      ),
    ).toBe(false);
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'ArrowDown', code: 'ArrowDown' }),
        createContext({ isInsideSpinbutton: true }),
        spinBundle.handlers,
      ),
    ).toBe(false);
    expect(spinBundle.spies.setActiveTab).not.toHaveBeenCalled();

    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'ArrowRight', code: 'ArrowRight' }),
        createContext({ isInsideSpinbutton: true }),
        spinBundle.handlers,
      ),
    ).toBe(true);
    expect(spinBundle.spies.setActiveTab).toHaveBeenCalledWith('pomodoro');
  });

  it('yields Space when focus is on a link or switch', () => {
    const { handlers, spies } = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: ' ', code: 'Space' }),
        createContext({ isLinkOrSwitch: true }),
        handlers,
      ),
    ).toBe(false);
    expect(spies.timerToggle).not.toHaveBeenCalled();
  });

  it('handles Alt+1..5 and Alt+, even when a modal is open, and works with Digit/Comma codes', () => {
    for (let i = 0; i < TAB_IDS.length; i += 1) {
      const expectedTab = TAB_IDS[i];
      const { handlers, spies } = createHandlers('world-clock');
      const handled = dispatchStageKeyboardShortcut(
        createEvent({
          key: String(i + 1),
          code: `Digit${i + 1}`,
          altKey: true,
        }),
        createContext({ hasOpenModal: true }),
        handlers,
      );
      expect(handled).toBe(true);
      expect(spies.closePanel).toHaveBeenCalledTimes(1);
      expect(spies.setActiveTab).toHaveBeenCalledWith(expectedTab);
    }

    // Layout-independent code fallback (e.g., Russian layout on Alt+,)
    const commaBundle = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: 'б', code: 'Comma', altKey: true }),
        createContext({ hasOpenModal: true }),
        commaBundle.handlers,
      ),
    ).toBe(true);
    expect(commaBundle.spies.togglePanel).toHaveBeenCalledWith('settings');

    // Still blocked when an alert is active or inside an editable input
    const alertBundle = createHandlers('timer');
    expect(
      dispatchStageKeyboardShortcut(
        createEvent({ key: ',', code: 'Comma', altKey: true }),
        createContext({ hasActiveAlert: true }),
        alertBundle.handlers,
      ),
    ).toBe(false);
    expect(alertBundle.spies.togglePanel).not.toHaveBeenCalled();
  });
});
