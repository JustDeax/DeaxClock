import { useEffect, useRef, type KeyboardEvent } from 'react';
import { ChevronDownIcon, ChevronUpIcon } from './Icons';

export interface BarrelProps {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly active?: boolean;
  readonly blinking?: boolean;
  readonly onChange?: (nextValue: number) => void;
  readonly label: string;
  readonly decreaseLabel?: string;
  readonly increaseLabel?: string;
  readonly size?: 'md' | 'lg' | 'xl';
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
  blinking = false,
  onChange,
  label,
  decreaseLabel,
  increaseLabel,
  size = 'lg',
  formatValue = defaultFormat,
}: BarrelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousRef = useRef<number>(wrapRange(Math.trunc(value), min, max));
  const directionRef = useRef<'up' | 'down'>('down');

  const normalized = wrapRange(Math.trunc(value), min, max);
  const previousValue = wrapRange(normalized - 1, min, max);
  const nextValue = wrapRange(normalized + 1, min, max);

  if (previousRef.current !== normalized) {
    const span = max - min + 1;
    const forwardDist = (normalized - previousRef.current + span) % span;
    directionRef.current = forwardDist <= span / 2 ? 'up' : 'down';
    previousRef.current = normalized;
  }

  const stepRef = useRef<(delta: number) => void>(() => undefined);
  stepRef.current = (delta: number): void => {
    if (!active || onChange === undefined) {
      return;
    }
    onChange(wrapRange(normalized + delta, min, max));
  };

  const hasOnChange = onChange !== undefined;

  useEffect(() => {
    const element = containerRef.current;
    if (element === null || !active || !hasOnChange) {
      return;
    }

    const handleNativeWheel = (event: WheelEvent): void => {
      event.preventDefault();
      if (event.deltaY === 0) {
        return;
      }
      stepRef.current(event.deltaY > 0 ? 1 : -1);
    };

    element.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', handleNativeWheel);
    };
  }, [active, hasOnChange]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!active || onChange === undefined) {
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      stepRef.current(-1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      stepRef.current(1);
    }
  };

  const currentTextClass =
    size === 'xl'
      ? 'md-barrel__current--xl'
      : size === 'lg'
        ? 'md-display-medium'
        : 'md-headline-medium';
  const neighborTextClass =
    size === 'xl'
      ? 'md-barrel__neighbor--xl'
      : size === 'lg'
        ? 'md-title-large'
        : 'md-title-medium';
  const minWidthClass =
    size === 'xl'
      ? 'min-w-[5.75rem] sm:min-w-[8.75rem] lg:min-w-[10.5rem]'
      : size === 'lg'
        ? 'min-w-[5.25rem] sm:min-w-[6.75rem]'
        : 'min-w-[4.5rem]';
  const barrelSizeClass = size === 'xl' ? 'md-barrel--xl' : '';
  const arrowIconSize = size === 'xl' ? 24 : 20;
  const unitLabelClass =
    size === 'xl' ? 'md-label-medium uppercase' : 'md-label-small uppercase';
  const rollClass =
    directionRef.current === 'up'
      ? 'md-barrel-roll-up'
      : 'md-barrel-roll-down';

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div
        ref={containerRef}
        role="spinbutton"
        tabIndex={active ? 0 : -1}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={normalized}
        aria-readonly={!active}
        data-active={active ? 'true' : 'false'}
        onKeyDown={handleKeyDown}
        className={`md-barrel ${barrelSizeClass} ${minWidthClass}`}
      >
        <button
          type="button"
          tabIndex={active ? 0 : -1}
          aria-label={decreaseLabel ?? `Decrease ${label}`}
          onClick={() => {
            stepRef.current(-1);
          }}
          className="md-barrel__arrow"
        >
          <ChevronUpIcon size={arrowIconSize} />
        </button>

        <div className="flex flex-col items-center justify-center overflow-hidden py-0.5 leading-none">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            disabled={!active}
            onClick={() => {
              stepRef.current(-1);
            }}
            className={`md-barrel__neighbor md-tabular-nums border-none bg-transparent p-0 ${active ? 'cursor-pointer' : 'cursor-default'} ${neighborTextClass}`}
          >
            {formatValue(previousValue)}
          </button>
          <span
            key={normalized}
            className={`md-barrel__current md-tabular-nums my-1 ${rollClass} ${blinking ? 'md-animate-pause-blink' : ''} ${currentTextClass}`}
          >
            {formatValue(normalized)}
          </span>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            disabled={!active}
            onClick={() => {
              stepRef.current(1);
            }}
            className={`md-barrel__neighbor md-tabular-nums border-none bg-transparent p-0 ${active ? 'cursor-pointer' : 'cursor-default'} ${neighborTextClass}`}
          >
            {formatValue(nextValue)}
          </button>
        </div>

        <button
          type="button"
          tabIndex={active ? 0 : -1}
          aria-label={increaseLabel ?? `Increase ${label}`}
          onClick={() => {
            stepRef.current(1);
          }}
          className="md-barrel__arrow"
        >
          <ChevronDownIcon size={arrowIconSize} />
        </button>
      </div>

      <span
        className={unitLabelClass}
        style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
      >
        {label}
      </span>
    </div>
  );
}
