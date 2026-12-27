import type { HTMLAttributes } from 'react';

export type CardVariant = 'filled' | 'elevated' | 'outlined';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  readonly variant?: CardVariant;
  readonly padding?: CardPadding;
  readonly interactive?: boolean;
}

const PADDING_CLASSES: Readonly<Record<CardPadding, string>> = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-7 sm:p-8',
};

export function Card({
  variant = 'filled',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  const classes = [
    'md-card',
    `md-card--${variant}`,
    PADDING_CLASSES[padding],
    interactive ? 'md-card--interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
