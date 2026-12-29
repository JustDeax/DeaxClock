import { t, type AppLocale, type TabId } from '../../application';
import { Button, CheckIcon, ModalWindow } from '../../ui';
import { START_PAGE_OPTIONS } from './startPages';

export interface StartPageWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly value: TabId;
  readonly locale: AppLocale;
  readonly onSelect: (tab: TabId) => void;
}

export function StartPageWindow({
  open,
  onClose,
  value,
  locale,
  onSelect,
}: StartPageWindowProps) {
  const modalTitle = t(locale, 'settings.startPage');

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={modalTitle}
      subtitle={t(locale, 'settings.startPageSubtitle')}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="sm"
      footer={
        <Button variant="surface" size="md" onClick={onClose}>
          {t(locale, 'common.close')}
        </Button>
      }
    >
      <div
        role="radiogroup"
        aria-label={t(locale, 'settings.startPageAria')}
        className="flex flex-col gap-2.5"
      >
        {START_PAGE_OPTIONS.map((option) => {
          const selected = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              data-selected={selected ? 'true' : 'false'}
              onClick={() => {
                onSelect(option.id);
                onClose();
              }}
              className="md-setting-row md-setting-row--interactive"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: selected
                      ? 'var(--md-sys-color-primary)'
                      : 'var(--md-sys-color-surface-container)',
                    color: selected
                      ? 'var(--md-sys-color-on-primary)'
                      : 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  {option.icon}
                </span>
                <div className="md-setting-info">
                  <span className="md-setting-name">
                    {t(locale, option.labelKey)}
                  </span>
                  <span className="md-setting-desc truncate">
                    {t(locale, option.descriptionKey)}
                  </span>
                </div>
              </div>

              {selected && (
                <span className="inline-flex shrink-0">
                  <CheckIcon size={18} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </ModalWindow>
  );
}
