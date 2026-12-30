import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, DEFAULT_TOKENS, DEMO_PROJECTS, PRESETS } from './data';
import {
  auditChecks,
  bestOnColor,
  contrastRatio,
  effectivePalette,
  filterProjects,
  hexToRgb,
  mixHex,
  relativeLuminance,
  tokensToCss,
  tokensToJson,
  validateBusinessName,
} from './logic';

describe('WCAG contrast maths', () => {
  it('black on white is 21 to 1 and a colour on itself is 1 to 1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#c92a1d', '#c92a1d')).toBeCloseTo(1, 10);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('luminance runs from 0 for black to 1 for white', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 10);
    expect(relativeLuminance('#777777')).toBeGreaterThan(relativeLuminance('#333333'));
  });

  it('parses short hex and picks readable text on a swatch', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(hexToRgb('#c92a1d')).toEqual([201, 42, 29]);
    expect(bestOnColor('#111111')).toBe('#ffffff');
    expect(bestOnColor('#ffe9a8')).toBe('#111111');
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
  });
});

describe('effective palette', () => {
  it('dark mode swaps surfaces but keeps the chosen accent', () => {
    const light = effectivePalette(DEFAULT_TOKENS, DEFAULT_PREFS);
    const dark = effectivePalette(DEFAULT_TOKENS, { ...DEFAULT_PREFS, dark: true });
    expect(light.bg).toBe(DEFAULT_TOKENS.bg);
    expect(dark.bg).not.toBe(light.bg);
    expect(dark.accent).toBe(DEFAULT_TOKENS.accent);
    expect(contrastRatio(dark.ink, dark.bg)).toBeGreaterThan(4.5);
  });

  it('high contrast makes muted text full ink', () => {
    const p = effectivePalette(DEFAULT_TOKENS, { ...DEFAULT_PREFS, highContrast: true });
    expect(p.muted).toBe(p.ink);
    expect(p.line).toBe(p.ink);
  });
});

describe('accessibility audit', () => {
  const targets = { total: 20, small: 0 };

  it('runs exactly ten checks and the defaults pass the contrast ones', () => {
    const checks = auditChecks(DEFAULT_TOKENS, DEFAULT_PREFS, targets);
    expect(checks).toHaveLength(10);
    expect(checks.slice(0, 5).every((c) => c.pass)).toBe(true);
    expect(checks[5].detail).toContain('20 visible controls');
  });

  it('fails a pale accent honestly with its exact ratio', () => {
    const pale = { ...DEFAULT_TOKENS, accent: '#ffe9a8' };
    const checks = auditChecks(pale, DEFAULT_PREFS, targets);
    const accent = checks.find((c) => c.name === 'Accent on background');
    expect(accent?.pass).toBe(false);
    expect(accent?.detail).toMatch(/1\.\d\d to 1/);
    // Text on the pale accent still passes because dark text is chosen.
    expect(checks.find((c) => c.name === 'Text on accent buttons')?.pass).toBe(true);
  });

  it('reports measured small targets and the unmeasured state', () => {
    const small = auditChecks(DEFAULT_TOKENS, DEFAULT_PREFS, { total: 20, small: 3 });
    expect(small[5].pass).toBe(false);
    expect(small[5].detail).toContain('3 of 20');
    const pending = auditChecks(DEFAULT_TOKENS, DEFAULT_PREFS, null);
    expect(pending[5].pass).toBe(false);
    expect(pending[5].detail).toContain('Measuring');
  });

  it('every preset keeps body text at AA or better', () => {
    for (const preset of PRESETS) {
      const checks = auditChecks(preset.tokens, DEFAULT_PREFS, targets);
      expect(checks[0].pass, preset.name).toBe(true);
      expect(checks[1].pass, preset.name).toBe(true);
    }
  });
});

describe('token export', () => {
  it('CSS export carries every token value', () => {
    const css = tokensToCss(DEFAULT_TOKENS);
    expect(css).toContain(`--color-accent: ${DEFAULT_TOKENS.accent};`);
    expect(css).toContain(`--radius: ${DEFAULT_TOKENS.radius}px;`);
    expect(css).toContain(`--font-size: ${DEFAULT_TOKENS.font}px;`);
    expect(css).not.toContain('\u2014');
  });

  it('JSON export parses and carries every token value', () => {
    const parsed = JSON.parse(tokensToJson(DEFAULT_TOKENS)) as {
      color: { accent: string };
      radius: string;
    };
    expect(parsed.color.accent).toBe(DEFAULT_TOKENS.accent);
    expect(parsed.radius).toBe(`${DEFAULT_TOKENS.radius}px`);
  });
});

describe('table filter and form validation', () => {
  it('filters demo projects by name, type or status', () => {
    expect(filterProjects(DEMO_PROJECTS, 'cafe')).toHaveLength(1);
    expect(filterProjects(DEMO_PROJECTS, 'live')).toHaveLength(2);
    expect(filterProjects(DEMO_PROJECTS, 'nothing-here')).toHaveLength(0);
    expect(filterProjects(DEMO_PROJECTS, '')).toHaveLength(DEMO_PROJECTS.length);
  });

  it('requires a business name', () => {
    expect(validateBusinessName('')).toBe('Please add a business name.');
    expect(validateBusinessName('   ')).toBe('Please add a business name.');
    expect(validateBusinessName('Sunrise Cafe')).toBeNull();
  });
});
