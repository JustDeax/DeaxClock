import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = resolve(process.cwd(), 'src');

type LayerName =
  | 'domain'
  | 'application'
  | 'infrastructure'
  | 'ui'
  | 'features'
  | 'app';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      if (entry === '__tests__') {
        continue;
      }
      results.push(...collectSourceFiles(fullPath));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

function extractImports(content: string): string[] {
  const imports: string[] = [];
  const regex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null = regex.exec(content);
  while (match !== null) {
    const specifier = match[1];
    if (specifier !== undefined) {
      imports.push(specifier);
    }
    match = regex.exec(content);
  }
  return imports;
}

function detectTargetLayer(fromFile: string, specifier: string): LayerName | null {
  if (!specifier.startsWith('.')) {
    return null;
  }
  const resolvedPath = resolve(fromFile, '..', specifier);
  const rel = relative(SRC_ROOT, resolvedPath);
  const firstSegment = rel.split(/[\\/]/)[0];
  switch (firstSegment) {
    case 'domain':
    case 'application':
    case 'infrastructure':
    case 'ui':
    case 'features':
    case 'app':
      return firstSegment;
    default:
      return null;
  }
}

describe('Clean Architecture & Code Quality Guards', () => {
  const allFiles = collectSourceFiles(SRC_ROOT);

  it('forbids any, @ts-ignore, @ts-expect-error, and empty catch blocks across src/', () => {
    const violations: string[] = [];

    for (const file of allFiles) {
      const content = readFileSync(file, 'utf-8');
      const rel = relative(process.cwd(), file);

      if (/(?::\s*any\b|\bas\s+any\b|<\s*any\s*>)/.test(content)) {
        violations.push(`${rel}: forbidden "any" type`);
      }
      if (/@ts-ignore/.test(content)) {
        violations.push(`${rel}: forbidden @ts-ignore`);
      }
      if (/@ts-expect-error/.test(content)) {
        violations.push(`${rel}: forbidden @ts-expect-error`);
      }
      if (/catch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(content)) {
        violations.push(`${rel}: forbidden empty catch {} block`);
      }
      if (/\b(XMLHttpRequest|WebSocket|EventSource)\s*\(/.test(content)) {
        violations.push(`${rel}: forbidden network API call in static client-side app`);
      }
      const layer = relative(SRC_ROOT, file).split(/[\\/]/)[0];
      if (layer !== 'infrastructure' && /\bfetch\s*\(/.test(content)) {
        violations.push(
          `${rel}: fetch() is forbidden outside src/infrastructure/ (optional public APIs with offline fallback only)`,
        );
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces layer dependency rules', () => {
    const allowedLayerImports: Readonly<Record<LayerName, readonly LayerName[]>> = {
      domain: ['domain'],
      application: ['domain', 'application'],
      infrastructure: ['domain', 'application', 'infrastructure'],
      ui: ['ui'],
      features: ['application', 'ui', 'features'],
      app: ['domain', 'application', 'infrastructure', 'ui', 'features', 'app'],
    };

    const violations: string[] = [];

    for (const file of allFiles) {
      const relFromSrc = relative(SRC_ROOT, file);
      const sourceLayer = relFromSrc.split(/[\\/]/)[0] as LayerName | undefined;
      if (sourceLayer === undefined || !(sourceLayer in allowedLayerImports)) {
        continue;
      }

      const content = readFileSync(file, 'utf-8');
      const imports = extractImports(content);

      for (const specifier of imports) {
        if (
          (sourceLayer === 'domain' ||
            sourceLayer === 'application' ||
            sourceLayer === 'infrastructure') &&
          (specifier === 'react' || specifier.startsWith('react-'))
        ) {
          violations.push(
            `${relFromSrc}: layer "${sourceLayer}" must not import "${specifier}"`,
          );
        }

        const targetLayer = detectTargetLayer(file, specifier);
        if (
          targetLayer !== null &&
          !allowedLayerImports[sourceLayer].includes(targetLayer)
        ) {
          violations.push(
            `${relFromSrc}: layer "${sourceLayer}" must not depend on "${targetLayer}" (via "${specifier}")`,
          );
        }
      }

      if (sourceLayer === 'domain') {
        if (/\b(window|document|localStorage|indexedDB)\b/.test(content)) {
          violations.push(
            `${relFromSrc}: domain layer must not reference browser globals`,
          );
        }
        if (/\bDate\.now\s*\(/.test(content)) {
          violations.push(
            `${relFromSrc}: domain layer must not call Date.now()`,
          );
        }
        if (/\bnew\s+Date\s*\(\s*\)/.test(content)) {
          violations.push(
            `${relFromSrc}: domain layer must not call new Date() without explicit timestamp`,
          );
        }
        if (/\b(setTimeout|setInterval|requestAnimationFrame)\s*\(/.test(content)) {
          violations.push(
            `${relFromSrc}: domain layer must not schedule timers directly`,
          );
        }
      }

      if (sourceLayer === 'features') {
        if (/\b(localStorage|indexedDB)\b/.test(content)) {
          violations.push(
            `${relFromSrc}: features layer must not access browser storage directly`,
          );
        }
        if (/\bsetInterval\s*\(/.test(content)) {
          violations.push(
            `${relFromSrc}: features layer must not call setInterval directly`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
