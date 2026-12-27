import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'filled' | 'tonal' | 'elevated' | 'outlined' | 'text';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly leadingIcon?: ReactNode;
  readonly trailingIcon?: ReactNode;
  readonly fullWidth?: boolean;
}

export function Button({
  variant = 'filled',
  size = 'md',
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    'md-btn',
    'md-state-layer',
    `md-btn--${variant}`,
    `md-btn--${size}`,
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} {...rest}>
      {leadingIcon !== undefined && (
        <span className="inline-flex shrink-0 items-center">{leadingIcon}</span>
      )}
      <span>{children}</span>
      {trailingIcon !== undefined && (
        <span className="inline-flex shrink-0 items-center">{trailingIcon}</span>
      )}
    </button>
  );
}
