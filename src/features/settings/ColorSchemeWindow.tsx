import { useEffect, useRef, useState } from 'react';
import {
  isHexColor,
  type ImageColorExtractorPort,
  type PaletteId,
} from '../../application';
import {
  Button,
  Card,
  CheckIcon,
  Chip,
  ImageIcon,
  ModalWindow,
} from '../../ui';

export interface PaletteDescriptor {
  readonly id: PaletteId;
  readonly label: string;
  readonly primary: string;
  readonly container: string;
  readonly surface: string;
}

export const PALETTE_DESCRIPTORS: readonly PaletteDescriptor[] = [
  { id: 'indigo', label: 'Indigo', primary: '#4355B9', container: '#DEE0FF', surface: '#F5F2FA' },
  { id: 'teal', label: 'Teal', primary: '#006A6A', container: '#9CF1F0', surface: '#EFF5F4' },
  { id: 'sage', label: 'Sage', primary: '#3A693B', container: '#BBF0B6', surface: '#F1F5EC' },
  { id: 'rose', label: 'Rose', primary: '#984061', container: '#FFD9E2', surface: '#FDF0F2' },
  { id: 'amber', label: 'Amber', primary: '#855400', container: '#FFDDB5', surface: '#FCF2E7' },
  { id: 'violet', label: 'Violet', primary: '#6750A4', container: '#EADDFF', surface: '#F7F2FA' },
];

export interface ColorSchemeWindowProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly activePaletteId: PaletteId;
  readonly customAccentHex: string | null;
  readonly onSelectPalette: (paletteId: PaletteId) => void;
  readonly onSelectCustomAccent: (hex: string | null) => void;
  readonly imageColorExtractor: ImageColorExtractorPort;
}

export function ColorSchemeWindow({
  open,
  onClose,
  activePaletteId,
  customAccentHex,
  onSelectPalette,
  onSelectCustomAccent,
  imageColorExtractor,
}: ColorSchemeWindowProps) {
  const activePalette =
    PALETTE_DESCRIPTORS.find((p) => p.id === activePaletteId) ??
    PALETTE_DESCRIPTORS[0];
  const [hexDraft, setHexDraft] = useState(
    customAccentHex ?? activePalette?.primary ?? '#4355B9',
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
    setHexDraft(customAccentHex ?? activePalette?.primary ?? '#4355B9');
    setImageStatus({ kind: 'idle', message: '' });
  }, [open, customAccentHex, activePalette]);

  const normalizedDraft = hexDraft.trim().toUpperCase();
  const isValidDraft = isHexColor(normalizedDraft);

  const handleImageFileChange = async (file: File | null): Promise<void> => {
    if (file === null) {
      return;
    }
    setImageStatus({ kind: 'loading', message: 'Extracting vibrant color...' });
    const result = await imageColorExtractor.extractAccentHex(file);
    if (!result.ok) {
      setImageStatus({ kind: 'error', message: result.error.message });
      return;
    }
    setHexDraft(result.value);
    onSelectCustomAccent(result.value);
    setImageStatus({
      kind: 'success',
      message: `Applied ${result.value} extracted from "${file.name}"`,
    });
  };

  return (
    <ModalWindow
      open={open}
      onClose={onClose}
      title="Color Scheme"
      subtitle="Pick a custom color, extract from an image, or choose a Material Design 3 palette"
      size="md"
      footer={
        <Button variant="filled" size="md" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Color Selector | Color import from image */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Custom Color Selector */}
          <Card variant="filled" padding="sm" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="md-title-small">Color Selector</span>
              {customAccentHex !== null && (
                <Chip variant="primary">Custom</Chip>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <label
                className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full"
                style={{
                  backgroundColor: isValidDraft ? normalizedDraft : '#4355B9',
                  border: '2px solid var(--md-sys-color-outline)',
                }}
                title="Pick custom accent color"
              >
                <input
                  type="color"
                  aria-label="Choose custom accent color"
                  value={isValidDraft ? normalizedDraft : '#4355B9'}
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
                aria-label="Custom hex color code"
                placeholder="#4355B9"
                onChange={(event) => {
                  const raw = event.target.value;
                  setHexDraft(raw);
                  const upper = raw.trim().toUpperCase();
                  if (isHexColor(upper)) {
                    onSelectCustomAccent(upper);
                  }
                }}
                className="md-text-input md-label-large md-tabular-nums w-full px-3 py-2 uppercase"
              />
            </div>

            {customAccentHex !== null && (
              <Button
                variant="text"
                size="sm"
                onClick={() => {
                  onSelectCustomAccent(null);
                  setImageStatus({ kind: 'idle', message: '' });
                }}
              >
                Clear custom accent
              </Button>
            )}
          </Card>

          {/* Color Import from Image (100% Client-Side Canvas) */}
          <Card variant="filled" padding="sm" className="flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="md-title-small">Import from Image</span>
              <span
                className="md-body-small"
                style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
              >
                Extract a Material You seed accent locally from any wallpaper or photo.
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="Import accent color from image"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                void handleImageFileChange(file);
                event.target.value = '';
              }}
              className="hidden"
            />

            <Button
              variant="tonal"
              size="md"
              leadingIcon={<ImageIcon size={18} />}
              disabled={imageStatus.kind === 'loading'}
              onClick={() => {
                fileInputRef.current?.click();
              }}
              fullWidth
            >
              {imageStatus.kind === 'loading'
                ? 'Analyzing...'
                : 'Import from Image'}
            </Button>
          </Card>
        </div>

        {imageStatus.kind !== 'idle' && (
          <p
            role="status"
            className="md-body-small m-0 rounded-2xl px-4 py-2.5"
            style={{
              backgroundColor:
                imageStatus.kind === 'error'
                  ? 'var(--md-sys-color-error-container)'
                  : 'var(--md-sys-color-primary-container)',
              color:
                imageStatus.kind === 'error'
                  ? 'var(--md-sys-color-on-error-container)'
                  : 'var(--md-sys-color-on-primary-container)',
            }}
          >
            {imageStatus.message}
          </p>
        )}

        <hr className="md-divider" />

        {/* Items: Grid of Palettes */}
        <div className="flex flex-col gap-3">
          <span className="md-title-medium">Built-in Palettes</span>
          <div
            role="radiogroup"
            aria-label="Material Design 3 color palettes"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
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
                  onClick={() => {
                    setHexDraft(palette.primary);
                    setImageStatus({ kind: 'idle', message: '' });
                    onSelectPalette(palette.id);
                  }}
                  className="md-state-layer flex items-center gap-3 rounded-2xl p-3.5 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? 'var(--md-sys-color-primary-container)'
                      : 'var(--md-sys-color-surface-container)',
                    color: selected
                      ? 'var(--md-sys-color-on-primary-container)'
                      : 'var(--md-sys-color-on-surface)',
                    border: selected
                      ? '2px solid var(--md-sys-color-primary)'
                      : '1px solid var(--md-sys-color-outline-variant)',
                  }}
                >
                  <span
                    className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(${palette.primary} 0deg 180deg, ${palette.container} 180deg 300deg, ${palette.surface} 300deg 360deg)`,
                      border: '1px solid var(--md-sys-color-outline-variant)',
                    }}
                  >
                    {selected && (
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: 'var(--md-sys-color-primary)',
                          color: 'var(--md-sys-color-on-primary)',
                        }}
                      >
                        <CheckIcon size={12} />
                      </span>
                    )}
                  </span>
                  <span className="md-label-large">{palette.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalWindow>
  );
}
