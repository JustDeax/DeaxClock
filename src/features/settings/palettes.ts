import type { PaletteId, TranslationKey } from '../../application';

export interface PaletteDescriptor {
  readonly id: PaletteId;
  readonly labelKey: TranslationKey;
  readonly primary: string;
}

export const PALETTE_DESCRIPTORS: readonly PaletteDescriptor[] = [
  { id: 'indigo', labelKey: 'palette.indigo', primary: '#5A73C8' },
  { id: 'teal', labelKey: 'palette.teal', primary: '#168F8E' },
  { id: 'sage', labelKey: 'palette.sage', primary: '#5C9452' },
  { id: 'rose', labelKey: 'palette.rose', primary: '#C9684A' },
  { id: 'amber', labelKey: 'palette.amber', primary: '#C9901E' },
  { id: 'violet', labelKey: 'palette.violet', primary: '#A86499' },
  { id: 'ocean', labelKey: 'palette.ocean', primary: '#2485C7' },
  { id: 'emerald', labelKey: 'palette.emerald', primary: '#1C9A6E' },
  { id: 'coral', labelKey: 'palette.coral', primary: '#E66445' },
  { id: 'crimson', labelKey: 'palette.crimson', primary: '#D14767' },
  { id: 'lavender', labelKey: 'palette.lavender', primary: '#836FE0' },
  { id: 'slate', labelKey: 'palette.slate', primary: '#617B91' },
];
