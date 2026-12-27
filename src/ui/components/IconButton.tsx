import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type IconButtonVariant = 'standard' | 'tonal' | 'filled' | 'outlined';
export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  readonly icon: ReactNode;
  readonly label: string;
  readonly variant?: IconButtonVariant;
  readonly size?: IconButtonSize;
  readonly selected?: boolean;
}

export function IconButton({
  icon,
  label,
  variant = 'standard',
  size = 'md',
  selected = false,
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  const classes = [
    'md-icon-btn',
    'md-state-layer',
    `md-icon-btn--${variant}`,
    `md-icon-btn--${size}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      data-selected={selected ? 'true' : 'false'}
      aria-pressed={selected || undefined}
      className={classes}
      {...rest}
    >
      {icon}
    </button>
  );
}
