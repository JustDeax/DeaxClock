import { useId } from 'react';
import { CheckIcon } from './Icons';

export interface SwitchProps {
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly label: string;
  readonly description?: string;
  readonly disabled?: boolean;
  readonly id?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
}: SwitchProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;

  return (
    <div className="flex w-full items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <label
          id={labelId}
          htmlFor={controlId}
          className="md-setting-name cursor-pointer select-none"
          style={{ color: 'var(--md-sys-color-on-surface)' }}
        >
          {label}
        </label>
        {description !== undefined && (
          <span className="md-setting-desc">{description}</span>
        )}
      </div>

      <button
        id={controlId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => {
          onCheckedChange(!checked);
        }}
        className="md-switch"
      >
        <span className="md-switch__thumb">
          {checked && <CheckIcon size={14} />}
        </span>
      </button>
    </div>
  );
}
