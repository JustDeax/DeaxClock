import { useEffect, useRef, useState } from 'react';
import {
  isHexColor,
  t,
  type AppLocale,
  type ClientIoError,
  type ImageColorExtractorPort,
  type PaletteId,
  type TranslationKey,
} from '../../application';
import { Button, ImageIcon, ModalWindow } from '../../ui';

export interface PaletteDescriptor {
  readonly id: PaletteId;
  readonly labelKey: TranslationKey;
  readonly primary: string;
  readonly container: string;
  readonly surface: string;
}

export const PALETTE_DESCRIPTORS: readonly PaletteDescriptor[] = [
  { id: 'indigo', labelKey: 'palette.indigo', primary: '#5A73C8', container: '#DBE1FF', surface: '#F9F9FF' },
  { id: 'teal', labelKey: 'palette.teal', primary: '#168F8E', container: '#9CF1F0', surface: '#F4FBFA' },
  { id: 'sage', labelKey: 'palette.sage', primary: '#5C9452', container: '#C2F0B4', surface: '#F7FBF2' },
  { id: 'rose', labelKey: 'palette.rose', primary: '#C9684A', container: '#FFDBCE', surface: '#FFF8F6' },
  { id: 'amber', labelKey: 'palette.amber', primary: '#C9901E', container: '#FFDF9E', surface: '#FFF8F1' },
  { id: 'violet', labelKey: 'palette.violet', primary: '#A86499', container: '#FFD7F3', surface: '#FFF7FA' },
  { id: 'ocean', labelKey: 'palette.ocean', primary: '#2485C7', container: '#CCE5FF', surface: '#F7F9FF' },
  { id: 'emerald', labelKey: 'palette.emerald', primary: '#1C9A6E', container: '#89F8C7', surface: '#F4FBF6' },
  { id: 'coral', labelKey: 'palette.coral', primary: '#E66445', container: '#FFDBD1', surface: '#FFF8F6' },
  { id: 'crimson', labelKey: 'palette.crimson', primary: '#D14767', container: '#FFD9DF', surface: '#FFF8F8' },
  { id: 'lavender', labelKey: 'palette.lavender', primary: '#836FE0', container: '#E6DEFF', surface: '#FAF8FF' },
  { id: 'slate', labelKey: 'palette.slate', primary: '#617B91', container: '#C9E6FF', surface: '#F7F9FB' },
];

function getImageErrorMessage(
  locale: AppLocale,
  code: ClientIoError['code'],
): string {
  switch (code) {
    case 'IMAGE_DECODE_FAILED':
      return t(locale, 'colorScheme.error.decodeFailed');
    case 'IMAGE_NO_VISIBLE_COLORS':
      return t(locale, 'colorScheme.error.noVisibleColors');
    default:
      return t(locale, 'colorScheme.error.generic');
  }
}

export interface ColorSchemeWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly activePaletteId: PaletteId;
  readonly customAccentHex: string | null;
  readonly locale: AppLocale;
  readonly onSelectPalette: (paletteId: PaletteId) => void;
  readonly onSelectCustomAccent: (hex: string | null) => void;
  readonly imageColorExtractor: ImageColorExtractorPort;
}

export function ColorSchemeWindow({
  open,
  onClose,
  activePaletteId,
  customAccentHex,
  locale,
  onSelectPalette,
  onSelectCustomAccent,
  imageColorExtractor,
}: ColorSchemeWindowProps) {
  const activePalette =
    PALETTE_DESCRIPTORS.find((p) => p.id === activePaletteId) ??
    PALETTE_DESCRIPTORS[0];
  const [hexDraft, setHexDraft] = useState(
    customAccentHex ?? activePalette?.primary ?? '#5A73C8',
  );
  const [imageStatus, setImageStatus] = useState<{
    readonly kind: 'idle' | 'loading' | 'success' | 'error';
    readonly message: string;
  }>({ kind: 'idle', message: '' });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setHexDraft(customAccentHex ?? activePalette?.primary ?? '#5A73C8');
    setImageStatus({ kind: 'idle', message: '' });
  }, [open, customAccentHex, activePalette]);

  const normalizedDraft = hexDraft.trim().toUpperCase();
  const isValidDraft = isHexColor(normalizedDraft);

  const handleImageFileChange = async (file: File | null): Promise<void> => {
    if (file === null) {
      return;
    }
    setImageStatus({
      kind: 'loading',
      message: t(locale, 'colorScheme.extracting'),
    });
    const result = await imageColorExtractor.extractAccentHex(file);
    if (!result.ok) {
      setImageStatus({
        kind: 'error',
        message: getImageErrorMessage(locale, result.error.code),
      });
      return;
    }
    setHexDraft(result.value);
    onSelectCustomAccent(result.value);
    setImageStatus({
      kind: 'success',
      message: t(locale, 'colorScheme.appliedFromImage', {
        hex: result.value,
        name: file.name,
      }),
    });
  };

  const modalTitle = t(locale, 'colorScheme.title');

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title={modalTitle}
      closeLabel={t(locale, 'common.closeNamed', { title: modalTitle })}
      size="md"
      footer={
        <Button variant="filled" size="md" onClick={onClose}>
          {t(locale, 'common.done')}
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Built-in Expressive Palettes */}
        <section
          className="md-settings-section"
          aria-label={t(locale, 'colorScheme.palettesAria')}
        >
          <h3 className="md-settings-section-title">
            {t(locale, 'colorScheme.palettesSection')}
          </h3>
          <div
            role="radiogroup"
            aria-label={t(locale, 'colorScheme.palettesRadioAria')}
            className="md-theme-swatches"
          >
            {PALETTE_DESCRIPTORS.map((palette) => {
              const selected =
                customAccentHex === null && activePaletteId === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-active={selected ? 'true' : 'false'}
                  onClick={() => {
                    setHexDraft(palette.primary);
                    setImageStatus({ kind: 'idle', message: '' });
                    onSelectPalette(palette.id);
                  }}
                  className="md-swatch-btn"
                >
                  <span
                    className="md-swatch-circle"
                    style={{ backgroundColor: palette.primary }}
                  />
                  <span>{t(locale, palette.labelKey)}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Seed Accent & Image Extraction */}
        <section
          className="md-settings-section"
          aria-label={t(locale, 'colorScheme.customAria')}
        >
          <h3 className="md-settings-section-title">
            {t(locale, 'colorScheme.customSection')}
          </h3>

          <div className="md-setting-row flex-wrap sm:flex-nowrap">
            <div className="md-setting-info">
              <span className="md-setting-name">
                {t(locale, 'colorScheme.hexAccent')}
              </span>
              <span className="md-setting-desc">
                {customAccentHex !== null
                  ? t(locale, 'colorScheme.hexActiveDesc', {
                      hex: customAccentHex,
                    })
                  : t(locale, 'colorScheme.hexPickDesc')}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <label
                className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full"
                style={{
                  backgroundColor: isValidDraft ? normalizedDraft : '#5A73C8',
                }}
                title={t(locale, 'colorScheme.pickColorTitle')}
              >
                <input
                  type="color"
                  aria-label={t(locale, 'colorScheme.pickColorAria')}
                  value={isValidDraft ? normalizedDraft : '#5A73C8'}
                  onChange={(event) => {
                    const nextHex = event.target.value.toUpperCase();
                    setHexDraft(nextHex);
                    onSelectCustomAccent(nextHex);
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>

              <input
                type="text"
                value={hexDraft}
                maxLength={7}
                aria-label={t(locale, 'colorScheme.hexInputAria')}
                placeholder="#5A73C8"
                onChange={(event) => {
                  const raw = event.target.value;
                  setHexDraft(raw);
                  const upper = raw.trim().toUpperCase();
                  if (isHexColor(upper)) {
                    onSelectCustomAccent(upper);
                  }
                }}
                className="md-text-input md-label-large md-tabular-nums h-10 w-28 px-3.5 uppercase"
              />

              {customAccentHex !== null && (
                <Button
                  variant="surface"
                  size="sm"
                  onClick={() => {
                    onSelectCustomAccent(null);
                    setImageStatus({ kind: 'idle', message: '' });
                  }}
                >
                  {t(locale, 'common.clear')}
                </Button>
              )}
            </div>
          </div>

          <div className="md-setting-row flex-wrap sm:flex-nowrap">
            <div className="md-setting-info">
              <span className="md-setting-name">
                {t(locale, 'colorScheme.importImage')}
              </span>
              <span className="md-setting-desc">
                {t(locale, 'colorScheme.importImageDesc')}
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label={t(locale, 'colorScheme.importImageAria')}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                void handleImageFileChange(file);
                event.target.value = '';
              }}
              className="hidden"
            />

            <Button
              variant="tonal"
              size="sm"
              leadingIcon={<ImageIcon size={17} />}
              disabled={imageStatus.kind === 'loading'}
              onClick={() => {
                fileInputRef.current?.click();
              }}
            >
              {imageStatus.kind === 'loading'
                ? t(locale, 'colorScheme.analyzing')
                : t(locale, 'colorScheme.chooseImage')}
            </Button>
          </div>

          {imageStatus.kind !== 'idle' && (
            <div
              role="status"
              className={`md-status-banner ${
                imageStatus.kind === 'error' ? 'md-status-banner--error' : ''
              }`}
            >
              <span className="md-body-small">{imageStatus.message}</span>
            </div>
          )}
        </section>
      </div>
    </ModalWindow>
  );
}
