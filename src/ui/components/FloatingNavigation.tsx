import type { ReactNode } from 'react';

export type NavigationPosition = 'bottom' | 'left' | 'right' | 'top';

export interface NavigationItem<TId extends string> {
  readonly id: TId;
  readonly label: string;
  readonly shortLabel?: string;
  readonly icon: ReactNode;
  readonly activeIcon?: ReactNode;
  readonly badge?: ReactNode;
}

export interface FloatingNavigationProps<TId extends string> {
  readonly items: readonly NavigationItem<TId>[];
  readonly activeId: TId;
  readonly onSelect: (id: TId) => void;
  readonly position: NavigationPosition;
  readonly ariaLabel?: string;
}

export function FloatingNavigation<TId extends string>({
  items,
  activeId,
  onSelect,
  position,
  ariaLabel = 'Primary navigation',
}: FloatingNavigationProps<TId>) {
  const isVertical = position === 'left' || position === 'right';

  return (
    <nav
      aria-label={ariaLabel}
      data-position={position}
      role="tablist"
      aria-orientation={isVertical ? 'vertical' : 'horizontal'}
      className="md-nav-rail"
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
            className="md-nav-item"
          >
            <span className="md-nav-item__indicator">
              {isActive && item.activeIcon !== undefined ? item.activeIcon : item.icon}
            </span>
            {item.badge}
            <span className="md-nav-item__label truncate max-w-full px-0.5">
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.shortLabel ?? item.label}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
