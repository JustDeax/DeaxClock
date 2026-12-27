import { useEffect, useId, type ReactNode } from 'react';
import { IconButton } from './IconButton';
import { CloseIcon } from './Icons';

export type ModalWindowSize = 'sm' | 'md' | 'lg';

export interface ModalWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly subtitle?: string;
  readonly size?: ModalWindowSize;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}

const SIZE_CLASSES: Readonly<Record<ModalWindowSize, string>> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
};

export function ModalWindow({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
}: ModalWindowProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="md-window-scrim md-animate-scrim fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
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
        className={`md-window-surface md-animate-window flex max-h-[88vh] w-full flex-col overflow-hidden ${SIZE_CLASSES[size]}`}
      >
        <header
          className="flex items-start justify-between gap-4 px-6 pt-6 pb-4"
          style={{ borderBottom: '1px solid var(--md-sys-color-outline-variant)' }}
        >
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
            label={`Close ${title}`}
            variant="tonal"
            size="md"
            onClick={onClose}
          />
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer !== undefined && (
          <footer
            className="flex items-center justify-end gap-3 px-6 py-4"
            style={{ borderTop: '1px solid var(--md-sys-color-outline-variant)' }}
          >
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
