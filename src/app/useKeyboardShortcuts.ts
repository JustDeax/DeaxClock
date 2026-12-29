import { useEffect } from 'react';
import type { AppContainer } from './container';
import {
  dispatchStageKeyboardShortcut,
  type ShortcutTargetContext,
} from './keyboardShortcuts';

function isEditableElement(target: EventTarget | null): boolean {
  if (target instanceof HTMLElement) {
    const tag = target.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    ) {
      return true;
    }
  }

  if (target instanceof Element) {
    return (
      target.closest('input, textarea, select, [contenteditable="true"]') !==
      null
    );
  }

  return false;
}

function buildTargetContext(
  target: EventTarget | null,
  container: AppContainer,
): ShortcutTargetContext {
  const element = target instanceof Element ? target : null;

  return {
    isEditable: isEditableElement(target),
    isInsideDragHandle:
      element !== null && element.closest('.md-drag-handle') !== null,
    isInsideSpinbutton:
      element !== null && element.closest('[role="spinbutton"]') !== null,
    isLinkOrSwitch:
      element !== null && element.closest('a, [role="switch"]') !== null,
    isNonTransportEnterTarget:
      element !== null &&
      element.closest(
        'a, .md-top-bar, .md-nav-rail, [data-hotkey-enter-ignore="true"]',
      ) !== null,
    hasActiveAlert: container.alertService.getSnapshot().activeAlert !== null,
    hasOpenModal:
      container.appShell.getSnapshot().activePanel !== null ||
      document.querySelector('[role="dialog"][aria-modal="true"]') !== null,
  };
}

export function useKeyboardShortcuts(container: AppContainer): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const context = buildTargetContext(event.target, container);
      const handled = dispatchStageKeyboardShortcut(event, context, {
        activeTab: container.appShell.getSnapshot().activeTab,
        setActiveTab: (tab) => {
          container.appShell.setActiveTab(tab);
        },
        closePanel: () => {
          container.appShell.closePanel();
        },
        togglePanel: (panel) => {
          container.appShell.togglePanel(panel);
        },
        timer: {
          toggleStartPause: () => {
            container.timer.toggleStartPause();
          },
          reset: () => {
            container.timer.reset();
          },
        },
        pomodoro: {
          toggleStartPause: () => {
            container.pomodoro.toggleStartPause();
          },
          resetPhase: () => {
            container.pomodoro.resetPhase();
          },
          nextPhase: () => {
            container.pomodoro.nextPhase();
          },
        },
        stopwatch: {
          toggleStartPause: () => {
            container.stopwatch.toggleStartPause();
          },
          reset: () => {
            container.stopwatch.reset();
          },
          lap: () => {
            container.stopwatch.lap();
          },
        },
      });

      if (handled) {
        event.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [container]);
}
