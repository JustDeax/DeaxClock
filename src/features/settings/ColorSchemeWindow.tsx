import { useEffect, useRef, useState } from 'react';
import {
  isHexColor,
  type ImageColorExtractorPort,
  type PaletteId,
} from '../../application';
import {
  Button,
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
  { id: 'indigo', label: 'Indigo', primary: '#5A73C8', container: '#DBE1FF', surface: '#F9F9FF' },
  { id: 'teal', label: 'Teal', primary: '#168F8E', container: '#9CF1F0', surface: '#F4FBFA' },
  { id: 'sage', label: 'Sage', primary: '#5C9452', container: '#C2F0B4', surface: '#F7FBF2' },
  { id: 'rose', label: 'Rose', primary: '#C9684A', container: '#FFDBCE', surface: '#FFF8F6' },
  { id: 'amber', label: 'Amber', primary: '#C9901E', container: '#FFDF9E', surface: '#FFF8F1' },
  { id: 'violet', label: 'Violet', primary: '#A86499', container: '#FFD7F3', surface: '#FFF7FA' },
  { id: 'ocean', label: 'Ocean', primary: '#2485C7', container: '#CCE5FF', surface: '#F7F9FF' },
  { id: 'emerald', label: 'Emerald', primary: '#1C9A6E', container: '#89F8C7', surface: '#F4FBF6' },
  { id: 'coral', label: 'Coral', primary: '#E66445', container: '#FFDBD1', surface: '#FFF8F6' },
  { id: 'crimson', label: 'Crimson', primary: '#D14767', container: '#FFD9DF', surface: '#FFF8F8' },
  { id: 'lavender', label: 'Lavender', primary: '#836FE0', container: '#E6DEFF', surface: '#FAF8FF' },
  { id: 'slate', label: 'Slate', primary: '#617B91', container: '#C9E6FF', surface: '#F7F9FB' },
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
      size="md"
      footer={
        <Button variant="filled" size="md" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Built-in Expressive Palettes */}
        <section className="md-settings-section" aria-label="Built-in palettes">
          <h3 className="md-settings-section-title">Material 3 Palettes</h3>
          <div
            role="radiogroup"
            aria-label="Material Design 3 color palettes"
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
                  <span>{palette.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Seed Accent & Image Extraction */}
        <section className="md-settings-section" aria-label="Custom accent">
          <h3 className="md-settings-section-title">Custom Seed Color</h3>

          <div className="md-setting-row flex-wrap sm:flex-nowrap">
            <div className="md-setting-info">
              <span className="md-setting-name">HEX Accent</span>
              <span className="md-setting-desc">
                {customAccentHex !== null
                  ? `Active custom seed ${customAccentHex}`
                  : 'Pick any custom seed color'}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <label
                className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full"
                style={{
                  backgroundColor: isValidDraft ? normalizedDraft : '#5A73C8',
                }}
                title="Pick custom accent color"
              >
                <input
                  type="color"
                  aria-label="Choose custom accent color"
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
                aria-label="Custom hex color code"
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
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="md-setting-row flex-wrap sm:flex-nowrap">
            <div className="md-setting-info">
              <span className="md-setting-name">Import from image</span>
              <span className="md-setting-desc">
                Extract a dominant Material You accent locally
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
              size="sm"
              leadingIcon={<ImageIcon size={17} />}
              disabled={imageStatus.kind === 'loading'}
              onClick={() => {
                fileInputRef.current?.click();
              }}
            >
              {imageStatus.kind === 'loading' ? 'Analyzing...' : 'Choose Image'}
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
