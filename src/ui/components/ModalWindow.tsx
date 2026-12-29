import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './IconButton';
import { CloseIcon } from './Icons';

export type ModalWindowSize = 'sm' | 'md' | 'lg';

export interface ModalWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly subtitle?: string;
  readonly subHeader?: ReactNode;
  readonly closeLabel?: string;
  readonly size?: ModalWindowSize;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}

const SIZE_CLASSES: Readonly<Record<ModalWindowSize, string>> = {
  sm: 'max-w-[460px]',
  md: 'max-w-[560px]',
  lg: 'max-w-[680px]',
};

export function ModalWindow({
  open,
  onClose,
  title,
  subtitle,
  subHeader,
  closeLabel,
  size = 'md',
  children,
  footer,
}: ModalWindowProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const content = (
    <div
      className="md-window-scrim md-animate-scrim fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-5"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`md-window-surface md-animate-window flex max-h-[90dvh] w-full flex-col overflow-hidden ${SIZE_CLASSES[size]}`}
      >
        <header className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="md-headline-small m-0"
              style={{ color: 'var(--md-sys-color-on-surface)' }}
            >
              {title}
            </h2>
            {subtitle !== undefined && (
              <p
                className="md-body-medium m-0 mt-1"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                {subtitle}
              </p>
            )}
          </div>
          <IconButton
            icon={<CloseIcon size={20} />}
            label={closeLabel ?? `Close ${title}`}
            variant="standard"
            size="md"
            onClick={onClose}
          />
        </header>

        {subHeader !== undefined && (
          <div className="shrink-0 px-6 pb-3">{subHeader}</div>
        )}

        <div className="flex-1 overflow-y-auto px-6 pt-1 pb-6">{children}</div>

        {footer !== undefined && (
          <footer className="md-window-footer flex items-center justify-end gap-2.5 px-6 py-4">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }

  return content;
}
