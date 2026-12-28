import type { ButtonHTMLAttributes } from 'react';
import { GripIcon } from './Icons';

export interface DragHandleProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly iconSize?: number;
}

export function DragHandle({
  iconSize = 16,
  className = '',
  type = 'button',
  ...rest
}: DragHandleProps) {
  return (
    <button
      type={type}
      className={`md-drag-handle ${className}`.trim()}
      {...rest}
    >
      <GripIcon size={iconSize} />
    </button>
  );
}
