import type { ReactNode } from 'react';
import { CheckIcon } from './Icons';

export interface SegmentedOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
  readonly icon?: ReactNode;
}

export interface SegmentedButtonProps<TValue extends string> {
  readonly options: readonly SegmentedOption<TValue>[];
  readonly value: TValue;
  readonly onChange: (value: TValue) => void;
  readonly ariaLabel: string;
  readonly fullWidth?: boolean;
}

export function SegmentedButton<TValue extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
}: SegmentedButtonProps<TValue>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`md-segmented ${fullWidth ? 'w-full' : ''}`}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => {
              onChange(option.value);
            }}
            className="md-segmented__item md-state-layer"
          >
            {selected ? (
              <CheckIcon size={16} />
            ) : (
              option.icon !== undefined && (
                <span className="inline-flex shrink-0">{option.icon}</span>
              )
            )}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
