import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, '..');
const TEMPLATE_PATH = join(
  REPO_ROOT,
  'src',
  'infrastructure',
  'theme',
  'clock-icon-template.svg',
);
const PUBLIC_DIR = join(REPO_ROOT, 'public');

// Default Indigo Light theme tokens (must stay in sync with src/ui/styles/tokens.css)
const DEFAULT_COLORS = {
  surface: '#F9F9FF',
  primary: '#43599B',
  primaryContainer: '#DBE1FF',
  onPrimaryContainer: '#00174B',
};

const MASKABLE_SAFE_ZONE_SCALE = 0.74;
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function extractSvgInnerContent(svgMarkup) {
  const openEnd = svgMarkup.indexOf('>');
  const closeStart = svgMarkup.lastIndexOf('</svg>');
  if (openEnd === -1 || closeStart === -1 || closeStart <= openEnd) {
    throw new Error('Invalid canonical SVG template: missing <svg> wrapper.');
  }
  return svgMarkup.slice(openEnd + 1, closeStart).trim();
}

function renderSvg(templateSvg, colors, options = {}) {
  const roleColors = {
    container: colors.primaryContainer,
    primary: colors.primary,
    'on-container': colors.onPrimaryContainer,
  };

  const inner = extractSvgInnerContent(templateSvg).replace(
    /<(path|rect)\b[^>]*\/?>/g,
    (tag) => {
      const roleMatch = /\bdata-role="([^"]+)"/.exec(tag);
      const role = roleMatch ? roleMatch[1] : undefined;
      if (!role || !(role in roleColors)) {
        return tag;
      }
      return tag
        .replace(/\bfill="currentColor"/, `fill="${roleColors[role]}"`)
        .replace(/\s*\bfill-opacity="[^"]*"/g, '');
    },
  );

  const sizeAttrs =
    typeof options.size === 'number'
      ? ` width="${options.size}" height="${options.size}"`
      : '';

  if (options.background) {
    const scale = options.safeZoneScale ?? MASKABLE_SAFE_ZONE_SCALE;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttrs} viewBox="0 0 24 24" fill="none">`,
      `  <rect width="24" height="24" fill="${options.background}" />`,
      `  <g transform="translate(12 12) scale(${scale}) translate(-12 -12)">`,
      inner
        .split('\n')
        .map((line) => `    ${line.trim()}`)
        .join('\n'),
      '  </g>',
      '</svg>',
      '',
    ].join('\n');
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttrs} viewBox="0 0 24 24" fill="none">`,
    inner
      .split('\n')
      .map((line) => `  ${line.trim()}`)
      .join('\n'),
    '</svg>',
    '',
  ].join('\n');
}

function detectConverter() {
  for (const candidate of ['rsvg-convert', 'magick', 'convert']) {
    try {
      execFileSync(candidate, ['--version'], { stdio: 'ignore' });
      return candidate;
    } catch (err) {
      if (err && typeof err === 'object' && err.code === 'ENOENT') {
        continue;
      }
      // Binary exists but returned non-zero for --version
      return candidate;
    }
  }
  throw new Error(
    'No SVG-to-PNG converter found. Install librsvg (rsvg-convert) or ImageMagick (magick/convert).',
  );
}

function rasterizeSvgToPng(converter, svgPath, pngPath, size) {
  if (converter === 'rsvg-convert') {
    execFileSync(
      'rsvg-convert',
      ['-w', String(size), '-h', String(size), '-f', 'png', '-o', pngPath, svgPath],
      { stdio: 'pipe' },
    );
    return;
  }

  execFileSync(
    converter,
    [
      '-background',
      'none',
      '-density',
      '384',
      svgPath,
      '-resize',
      `${size}x${size}`,
      `PNG32:${pngPath}`,
    ],
    { stdio: 'pipe' },
  );
}

function validatePngFile(filePath, expectedSize) {
  const buf = readFileSync(filePath);
  if (buf.length < 24) {
    throw new Error(`PNG too small (${buf.length} bytes): ${filePath}`);
  }
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error(`Invalid PNG signature in ${filePath}`);
  }
  const chunkType = buf.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') {
    throw new Error(`Expected IHDR chunk in ${filePath}, got "${chunkType}"`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== expectedSize || height !== expectedSize) {
    throw new Error(
      `Expected ${expectedSize}x${expectedSize} in ${filePath}, got ${width}x${height}`,
    );
  }
  return { width, height, bytes: buf.length };
}

function main() {
  const templateSvg = readFileSync(TEMPLATE_PATH, 'utf-8');
  const converter = detectConverter();

  const anySvg = renderSvg(templateSvg, DEFAULT_COLORS);
  const maskableSvg = renderSvg(templateSvg, DEFAULT_COLORS, {
    background: DEFAULT_COLORS.surface,
    safeZoneScale: MASKABLE_SAFE_ZONE_SCALE,
  });

  const faviconPath = join(PUBLIC_DIR, 'favicon.svg');
  writeFileSync(faviconPath, anySvg, 'utf-8');

  const tmpDir = mkdtempSync(join(tmpdir(), 'deax-clock-icons-'));
  try {
    const anySvgTmp = join(tmpDir, 'any.svg');
    const maskableSvgTmp = join(tmpDir, 'maskable.svg');
    writeFileSync(anySvgTmp, anySvg, 'utf-8');
    writeFileSync(maskableSvgTmp, maskableSvg, 'utf-8');

    const outputs = [
      { file: 'icon-192.png', size: 192, src: anySvgTmp },
      { file: 'icon-512.png', size: 512, src: anySvgTmp },
      { file: 'icon-192-maskable.png', size: 192, src: maskableSvgTmp },
      { file: 'icon-512-maskable.png', size: 512, src: maskableSvgTmp },
    ];

    console.log(`Generated public/favicon.svg (converter: ${converter})`);
    for (const target of outputs) {
      const outPath = join(PUBLIC_DIR, target.file);
      rasterizeSvgToPng(converter, target.src, outPath, target.size);
      const info = validatePngFile(outPath, target.size);
      console.log(
        `Generated public/${target.file} (${info.width}x${info.height}, ${info.bytes} bytes)`,
      );
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
