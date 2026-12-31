import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const INDEX_CSS_PATH = resolve(process.cwd(), 'src/ui/styles/index.css');
const POSITIONS = ['left', 'right', 'top', 'bottom'] as const;

function extractAtRuleBlocks(css: string, headerPattern: RegExp): string[] {
  const blocks: string[] = [];
  const globalPattern = new RegExp(headerPattern.source, 'g');
  let match: RegExpExecArray | null = globalPattern.exec(css);

  while (match !== null) {
    const openBrace = css.indexOf('{', match.index);
    if (openBrace === -1) {
      break;
    }

    let depth = 0;
    let cursor = openBrace;
    for (; cursor < css.length; cursor += 1) {
      const ch = css[cursor];
      if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          blocks.push(css.slice(openBrace + 1, cursor));
          break;
        }
      }
    }

    globalPattern.lastIndex = cursor + 1;
    match = globalPattern.exec(css);
  }

  return blocks;
}

interface CssRule {
  readonly selectors: readonly string[];
  readonly body: string;
}

function parseTopLevelRules(cssBlock: string): CssRule[] {
  const cleaned = cssBlock.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRule[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    const openBrace = cleaned.indexOf('{', cursor);
    if (openBrace === -1) {
      break;
    }

    const selectorText = cleaned.slice(cursor, openBrace).trim();
    let depth = 0;
    let end = openBrace;
    for (; end < cleaned.length; end += 1) {
      const ch = cleaned[end];
      if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          break;
        }
      }
    }

    const body = cleaned.slice(openBrace + 1, end).trim();
    if (!selectorText.startsWith('@') && selectorText.length > 0) {
      const selectors = selectorText
        .split(',')
        .map((sel) => sel.replace(/\s+/g, ' ').trim())
        .filter((sel) => sel.length > 0);
      rules.push({ selectors, body });
    }

    cursor = end + 1;
  }

  return rules;
}

function findRuleMatching(
  rules: readonly CssRule[],
  predicate: (selector: string) => boolean,
): CssRule | undefined {
  return rules.find((rule) => rule.selectors.some(predicate));
}

describe('Mobile Layout & Horizontal Overflow Regression Guards', () => {
  const css = readFileSync(INDEX_CSS_PATH, 'utf-8');
  const topLevelRules = parseTopLevelRules(css);
  const mobileShellBlocks = extractAtRuleBlocks(
    css,
    /@media\s*\(\s*max-width\s*:\s*780px\s*\)/,
  );
  const mobileShellRules = mobileShellBlocks.flatMap(parseTopLevelRules);
  const compactMobileBlocks = extractAtRuleBlocks(
    css,
    /@media\s*\(\s*max-width\s*:\s*480px\s*\)/,
  );
  const compactMobileRules = compactMobileBlocks.flatMap(parseTopLevelRules);

  it('uses minmax(0, 1fr) on all desktop .md-app-shell dock grid tracks', () => {
    for (const dock of POSITIONS) {
      const rule = findRuleMatching(
        topLevelRules,
        (sel) => sel === `.md-app-shell[data-dock='${dock}']`,
      );
      expect(rule, `missing desktop rule for data-dock='${dock}'`).toBeDefined();
      expect(rule?.body).toContain('minmax(0, 1fr)');
      const withoutSafeTracks = (rule?.body ?? '').replace(
        /minmax\(\s*0\s*,\s*1fr\s*\)/g,
        '',
      );
      expect(withoutSafeTracks).not.toMatch(/\b1fr\b/);
    }
  });

  it('prevents .md-nav-rail and .md-stage__inner from stretching grid tracks', () => {
    const navRail = findRuleMatching(
      topLevelRules,
      (sel) => sel === '.md-nav-rail',
    );
    expect(navRail).toBeDefined();
    expect(navRail?.body).toMatch(/\bmin-width\s*:\s*0\b/);
    expect(navRail?.body).toMatch(/\bmax-width\s*:\s*100%/);

    const stageInner = findRuleMatching(
      topLevelRules,
      (sel) => sel === '.md-stage__inner',
    );
    expect(stageInner).toBeDefined();
    expect(stageInner?.body).toMatch(/\bmin-width\s*:\s*0\b/);
    expect(stageInner?.body).toMatch(/\bmax-width\s*:[^;]*100%/);
  });

  it('uses minmax(0, 1fr) for mobile shell columns and rows across all dock positions', () => {
    expect(mobileShellBlocks.length).toBeGreaterThan(0);

    for (const dock of POSITIONS) {
      const rule = findRuleMatching(
        mobileShellRules,
        (sel) => sel === `.md-app-shell[data-dock='${dock}']`,
      );
      expect(rule, `missing mobile shell rule for data-dock='${dock}'`).toBeDefined();
      expect(rule?.body).toMatch(
        /grid-template-columns\s*:\s*minmax\(\s*0\s*,\s*1fr\s*\)/,
      );
      expect(rule?.body).toMatch(
        /grid-template-rows\s*:\s*minmax\(\s*0\s*,\s*1fr\s*\)\s+auto/,
      );
    }
  });

  it('overrides [data-position] .md-nav-item min-width with equal or higher specificity on mobile', () => {
    for (const position of POSITIONS) {
      const matchingRule = findRuleMatching(
        mobileShellRules,
        (sel) =>
          sel === `.md-nav-rail[data-position='${position}'] .md-nav-item` ||
          sel === '.md-nav-rail[data-position] .md-nav-item',
      );
      expect(
        matchingRule,
        `missing mobile nav-item specificity override for data-position='${position}'`,
      ).toBeDefined();
      expect(matchingRule?.body).toMatch(/\bmin-width\s*:\s*0\b/);
      expect(matchingRule?.body).toMatch(/\bflex\s*:\s*1\s+1\s+0\b/);
      expect(matchingRule?.body).toMatch(/\boverflow\s*:\s*hidden\b/);
    }

    const indicatorRule = findRuleMatching(
      mobileShellRules,
      (sel) => sel === '.md-nav-item__indicator',
    );
    expect(indicatorRule).toBeDefined();
    expect(indicatorRule?.body).toMatch(/\bmax-width\s*:\s*100%/);
  });

  it('keeps timer barrel picker compact enough to avoid horizontal overflow on <= 480px screens', () => {
    const barrelRule = findRuleMatching(
      compactMobileRules,
      (sel) => sel === '.md-barrel--xl',
    );
    expect(barrelRule).toBeDefined();
    expect(barrelRule?.body).toMatch(/\bmin-width\s*:\s*0\b/);

    const pickerStageRule = findRuleMatching(
      topLevelRules,
      (sel) => sel === '.md-time-picker-stage',
    );
    expect(pickerStageRule).toBeDefined();
    expect(pickerStageRule?.body).toMatch(/\bmax-width\s*:\s*100%/);
  });
});
