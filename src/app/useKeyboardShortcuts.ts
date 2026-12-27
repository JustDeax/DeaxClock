import { useEffect } from 'react';
import { TAB_IDS, type AppShellController } from '../application';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function useKeyboardShortcuts(controller: AppShellController): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (isEditableTarget(event.target)) {
        return;
      }

      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        if (event.key >= '1' && event.key <= '5') {
          const tabIndex = Number(event.key) - 1;
          const targetTab = TAB_IDS[tabIndex];
          if (targetTab !== undefined) {
            event.preventDefault();
            controller.closePanel();
            controller.setActiveTab(targetTab);
          }
          return;
        }

        if (event.key === ',') {
          event.preventDefault();
          controller.togglePanel('settings');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [controller]);
}
