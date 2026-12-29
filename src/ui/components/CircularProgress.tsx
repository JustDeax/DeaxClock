import type { ReactNode } from 'react';

export type CircularProgressTone = 'primary' | 'tertiary' | 'secondary' | 'error';

export interface CircularProgressProps {
  /** Normalized progress value between 0 and 1 */
  readonly progress: number;
  /** Optional max width in px; defaults to stage-scale clamp(300px, min(88vw, 56dvh), 550px) */
  readonly size?: number;
  readonly strokeWidth?: number;
  readonly tone?: CircularProgressTone;
  readonly ariaLabel?: string;
  readonly children?: ReactNode;
}

const TONE_STROKES: Readonly<Record<CircularProgressTone, string>> = {
  primary: 'var(--md-sys-color-primary)',
  tertiary: 'var(--md-sys-color-tertiary)',
  secondary: 'var(--md-sys-color-secondary)',
  error: 'var(--md-sys-color-error)',
};

export function CircularProgress({
  progress,
  size,
  strokeWidth = 10,
  tone = 'primary',
  ariaLabel = 'Progress',
  children,
}: CircularProgressProps) {
  const clamped = Math.max(
    0,
    Math.min(1, Number.isFinite(progress) ? progress : 0),
  );
  const dashOffset = 100 * (1 - clamped);
  const resolvedWidth =
    size !== undefined
      ? `min(82vw, ${size}px)`
      : 'clamp(300px, min(88vw, 56dvh), 550px)';

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className="md-ring-shell"
      style={{ width: resolvedWidth }}
    >
      <svg
        viewBox="0 0 220 220"
        className="md-ring-svg"
        aria-hidden="true"
      >
        <circle
          cx="110"
          cy="110"
          r="100"
          className="md-ring-track"
          strokeWidth={strokeWidth}
        />
        <circle
          cx="110"
          cy="110"
          r="100"
          pathLength={100}
          className="md-ring-progress"
          stroke={TONE_STROKES[tone]}
          strokeWidth={strokeWidth}
          strokeDasharray={100}
          strokeDashoffset={dashOffset}
        />
      </svg>

      {children !== undefined && (
        <div className="relative z-10 flex w-[82%] flex-col items-center justify-center gap-1.5 text-center">
          {children}
        </div>
      )}
    </div>
  );
}
