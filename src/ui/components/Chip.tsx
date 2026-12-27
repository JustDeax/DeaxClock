import type { ReactNode } from 'react';

export type ChipVariant = 'surface' | 'primary' | 'tertiary';

export interface ChipProps {
  readonly variant?: ChipVariant;
  readonly icon?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Chip({
  variant = 'surface',
  icon,
  children,
  className = '',
}: ChipProps) {
  const variantClass =
    variant === 'surface' ? '' : `md-chip--${variant}`;

  return (
    <span className={`md-chip ${variantClass} ${className}`.trim()}>
      {icon !== undefined && (
        <span className="inline-flex shrink-0 items-center">{icon}</span>
      )}
      <span>{children}</span>
    </span>
  );
}
