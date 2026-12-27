import type { KeyboardEvent, WheelEvent } from 'react';
import { ChevronDownIcon, ChevronUpIcon } from './Icons';

export interface BarrelProps {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly active?: boolean;
  readonly onChange?: (nextValue: number) => void;
  readonly label: string;
  readonly size?: 'md' | 'lg';
  readonly formatValue?: (val: number) => string;
}

function wrapRange(value: number, min: number, max: number): number {
  const span = max - min + 1;
  if (span <= 0) {
    return min;
  }
  return ((((value - min) % span) + span) % span) + min;
}

function defaultFormat(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function Barrel({
  value,
  min,
  max,
  active = true,
  onChange,
  label,
  size = 'lg',
  formatValue = defaultFormat,
}: BarrelProps) {
  const normalized = wrapRange(Math.trunc(value), min, max);
  const previousValue = wrapRange(normalized - 1, min, max);
  const nextValue = wrapRange(normalized + 1, min, max);

  const step = (delta: number): void => {
    if (!active || onChange === undefined) {
      return;
    }
    onChange(wrapRange(normalized + delta, min, max));
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>): void => {
    if (!active || onChange === undefined) {
      return;
    }
    event.preventDefault();
    step(event.deltaY > 0 ? 1 : -1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!active || onChange === undefined) {
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      step(1);
    }
  };

  const currentTextClass =
    size === 'lg' ? 'md-display-medium' : 'md-headline-medium';
  const neighborTextClass = size === 'lg' ? 'md-title-large' : 'md-title-medium';
  const minWidthClass = size === 'lg' ? 'min-w-[5.25rem]' : 'min-w-[4rem]';

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div
        role="spinbutton"
        tabIndex={active ? 0 : -1}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={normalized}
        aria-readonly={!active}
        data-active={active ? 'true' : 'false'}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className={`md-barrel ${minWidthClass}`}
      >
        <button
          type="button"
          tabIndex={active ? 0 : -1}
          aria-label={`Decrease ${label}`}
          onClick={() => {
            step(-1);
          }}
          className="md-barrel__arrow md-state-layer"
        >
          <ChevronUpIcon size={20} />
        </button>

        <div className="flex flex-col items-center justify-center py-0.5 leading-none">
          <span
            aria-hidden="true"
            className={`md-barrel__neighbor md-tabular-nums ${neighborTextClass}`}
          >
            {formatValue(previousValue)}
          </span>
          <span
            className={`md-barrel__current md-tabular-nums my-1 ${currentTextClass}`}
          >
            {formatValue(normalized)}
          </span>
          <span
            aria-hidden="true"
            className={`md-barrel__neighbor md-tabular-nums ${neighborTextClass}`}
          >
            {formatValue(nextValue)}
          </span>
        </div>

        <button
          type="button"
          tabIndex={active ? 0 : -1}
          aria-label={`Increase ${label}`}
          onClick={() => {
            step(1);
          }}
          className="md-barrel__arrow md-state-layer"
        >
          <ChevronDownIcon size={20} />
        </button>
      </div>

      <span
        className="md-label-small uppercase"
        style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
      >
        {label}
      </span>
    </div>
  );
}
