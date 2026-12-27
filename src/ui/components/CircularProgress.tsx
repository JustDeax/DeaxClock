import type { ReactNode } from 'react';

export interface CircularProgressProps {
  /** Normalized progress value between 0 and 1 */
  readonly progress: number;
  readonly size?: number;
  readonly strokeWidth?: number;
  readonly ariaLabel?: string;
  readonly children?: ReactNode;
}

export function CircularProgress({
  progress,
  size = 240,
  strokeWidth = 10,
  ariaLabel = 'Progress',
  children,
}: CircularProgressProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--md-sys-color-surface-container-highest)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--md-sys-color-primary)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition:
              'stroke-dashoffset var(--md-sys-motion-duration-medium2) var(--md-sys-motion-easing-emphasized)',
          }}
        />
      </svg>

      {children !== undefined && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          {children}
        </div>
      )}
    </div>
  );
}
