import { err, ok, type Result } from '../../domain';
import type { ClientIoError, ImageColorExtractorPort } from '../../application';

function toHexByte(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');
}

/**
 * Computes a vibrant, balanced accent hex color from raw RGBA pixel data.
 * Uses quantized color buckets weighted by saturation and mid-range lightness
 * so near-white and near-black backgrounds do not wash out the accent.
 */
export function extractVibrantHexFromRgba(
  rgba: Uint8ClampedArray,
): string | null {
  if (rgba.length < 4) {
    return null;
  }

  interface Bucket {
    weight: number;
    rSum: number;
    gSum: number;
    bSum: number;
  }

  const buckets = new Map<number, Bucket>();
  let fallbackR = 0;
  let fallbackG = 0;
  let fallbackB = 0;
  let opaquePixels = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const a = rgba[i + 3] ?? 255;

    if (a < 128) {
      continue;
    }

    opaquePixels += 1;
    fallbackR += r;
    fallbackG += g;
    fallbackB += b;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const lightness = (max + min) / 510; // 0..1
    const saturation =
      delta === 0 ? 0 : delta / (255 * (1 - Math.abs(2 * lightness - 1)));

    // Favor vibrant mid-tone pixels for a clean M3 seed color
    const lightnessWeight = Math.max(0.05, 1 - Math.abs(lightness - 0.5) * 1.8);
    const weight = (0.15 + saturation * saturation * 2.5) * lightnessWeight;

    // Quantize to 4 bits per channel (4096 possible buckets)
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const existing = buckets.get(key);
    if (existing !== undefined) {
      existing.weight += weight;
      existing.rSum += r * weight;
      existing.gSum += g * weight;
      existing.bSum += b * weight;
    } else {
      buckets.set(key, {
        weight,
        rSum: r * weight,
        gSum: g * weight,
        bSum: b * weight,
      });
    }
  }

  if (opaquePixels === 0) {
    return null;
  }

  let bestBucket: Bucket | null = null;
  for (const bucket of buckets.values()) {
    if (bestBucket === null || bucket.weight > bestBucket.weight) {
      bestBucket = bucket;
    }
  }

  if (bestBucket !== null && bestBucket.weight > 0) {
    const r = bestBucket.rSum / bestBucket.weight;
    const g = bestBucket.gSum / bestBucket.weight;
    const b = bestBucket.bSum / bestBucket.weight;
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`.toUpperCase();
  }

  return `#${toHexByte(fallbackR / opaquePixels)}${toHexByte(fallbackG / opaquePixels)}${toHexByte(fallbackB / opaquePixels)}`.toUpperCase();
}

function loadImageElement(blob: Blob): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to decode selected image file.'));
    };
    image.src = objectUrl;
  });
}

export class ImageColorExtractor implements ImageColorExtractorPort {
  public async extractAccentHex(
    file: Blob,
  ): Promise<Result<string, ClientIoError>> {
    if (typeof document === 'undefined') {
      return err({
        code: 'IMAGE_DECODE_FAILED',
        message: 'Canvas image decoding is unavailable in this environment.',
      });
    }

    try {
      const sampleSize = 48;
      const canvas = document.createElement('canvas');
      canvas.width = sampleSize;
      canvas.height = sampleSize;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx === null) {
        return err({
          code: 'IMAGE_DECODE_FAILED',
          message: 'Unable to initialize 2D canvas context.',
        });
      }

      if (typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        try {
          ctx.drawImage(bitmap, 0, 0, sampleSize, sampleSize);
        } finally {
          bitmap.close();
        }
      } else {
        const img = await loadImageElement(file);
        ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
      }

      const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
      const hex = extractVibrantHexFromRgba(imageData.data);
      if (hex === null) {
        return err({
          code: 'IMAGE_NO_VISIBLE_COLORS',
          message: 'Image contains no visible pixels to extract a color from.',
        });
      }

      return ok(hex);
    } catch (error: unknown) {
      return err({
        code: 'IMAGE_DECODE_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to extract color from image.',
      });
    }
  }
}
