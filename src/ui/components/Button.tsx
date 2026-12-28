import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant =
  | 'filled'
  | 'tonal'
  | 'surface'
  | 'elevated'
  | 'outlined'
  | 'text'
  | 'hero';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl' | 'circle';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly active?: boolean;
  readonly running?: boolean;
  readonly leadingIcon?: ReactNode;
  readonly trailingIcon?: ReactNode;
  readonly fullWidth?: boolean;
}

export function Button({
  variant = 'filled',
  size = 'md',
  active = false,
  running = false,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const isMorphRunning = active || running;
  const classes = [
    'md-btn',
    `md-btn--${variant}`,
    variant === 'hero' && size === 'md' ? '' : `md-btn--${size}`,
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      data-running={isMorphRunning ? 'true' : 'false'}
      className={classes}
      {...rest}
    >
      {leadingIcon !== undefined && (
        <span className="inline-flex shrink-0 items-center">{leadingIcon}</span>
      )}
      {children !== undefined && <span>{children}</span>}
      {trailingIcon !== undefined && (
        <span className="inline-flex shrink-0 items-center">{trailingIcon}</span>
      )}
    </button>
  );
}
