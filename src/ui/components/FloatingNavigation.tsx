import type { ReactNode } from 'react';

export type NavigationPosition = 'bottom' | 'left' | 'right' | 'top';

export interface NavigationItem<TId extends string> {
  readonly id: TId;
  readonly label: string;
  readonly shortLabel?: string;
  readonly icon: ReactNode;
}

export interface FloatingNavigationProps<TId extends string> {
  readonly items: readonly NavigationItem<TId>[];
  readonly activeId: TId;
  readonly onSelect: (id: TId) => void;
  readonly position: NavigationPosition;
  readonly ariaLabel?: string;
}

const POSITION_WRAPPER_CLASSES: Readonly<Record<NavigationPosition, string>> = {
  bottom:
    'fixed bottom-4 left-1/2 z-30 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[34rem] md:w-auto md:max-w-none',
  top: 'fixed bottom-4 left-1/2 z-30 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[34rem] md:bottom-auto md:top-[4.75rem] md:w-auto md:max-w-none',
  left: 'fixed bottom-4 left-1/2 z-30 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[34rem] md:bottom-auto md:left-4 md:top-1/2 md:translate-x-0 md:-translate-y-1/2 md:w-auto',
  right:
    'fixed bottom-4 left-1/2 z-30 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[34rem] md:bottom-auto md:left-auto md:right-4 md:top-1/2 md:translate-x-0 md:-translate-y-1/2 md:w-auto',
};

const LIST_DIRECTION_CLASSES: Readonly<Record<NavigationPosition, string>> = {
  bottom: 'flex-row justify-around md:justify-center gap-1 sm:gap-2 px-2.5 py-2',
  top: 'flex-row justify-around md:justify-center gap-1 sm:gap-2 px-2.5 py-2',
  left: 'flex-row md:flex-col justify-around md:justify-center gap-1 sm:gap-2 px-2.5 py-2 md:py-3 md:px-2',
  right:
    'flex-row md:flex-col justify-around md:justify-center gap-1 sm:gap-2 px-2.5 py-2 md:py-3 md:px-2',
};

export function FloatingNavigation<TId extends string>({
  items,
  activeId,
  onSelect,
  position,
  ariaLabel = 'Primary navigation',
}: FloatingNavigationProps<TId>) {
  return (
    <nav
      aria-label={ariaLabel}
      className={POSITION_WRAPPER_CLASSES[position]}
    >
      <div
        role="tablist"
        aria-orientation={
          position === 'left' || position === 'right' ? 'vertical' : 'horizontal'
        }
        className={`md-floating-nav flex items-center ${LIST_DIRECTION_CLASSES[position]}`}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-current={isActive ? 'page' : undefined}
              data-active={isActive ? 'true' : 'false'}
              onClick={() => {
                onSelect(item.id);
              }}
              className="md-nav-item flex-1 md:flex-none"
            >
              <span className="md-nav-item__indicator">{item.icon}</span>
              <span className="md-label-medium truncate max-w-[5.25rem]">
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.shortLabel ?? item.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
