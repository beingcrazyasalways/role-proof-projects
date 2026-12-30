import { describe, expect, it } from 'vitest';
import {
  RULES, assemblePrompt, compareVerdict, diffSummary, filterTemplates, scoreFreeText, scoreParts, verdictFor, wordCount,
  type PromptParts, type PromptVersion,
} from './logic';
import { COMPARE_DEFAULTS, DEFAULT_PARTS, DEMO_VERSION_DRAFTS, EMPTY_PARTS, TEMPLATES, TEMPLATE_CATEGORIES } from './data';

const full: PromptParts = { ...DEFAULT_PARTS, example: 'Step 1: open Settings. Step 2: tap Reset password.' };

describe('scoreParts', () => {
  it('rule weights sum to 100 across six rules', () => {
    expect(RULES).toHaveLength(6);
    expect(RULES.reduce((a, r) => a + r.pts, 0)).toBe(100);
  });
  it('empty prompt scores 0 and every rule misses with a tip', () => {
    const r = scoreParts(EMPTY_PARTS);
    expect(r.total).toBe(0);
    expect(r.rules.every((x) => !x.pass && x.earned === 0 && x.tip.length > 0)).toBe(true);
  });
  it('default builder parts score 90, only the example misses', () => {
    const r = scoreParts(DEFAULT_PARTS);
    expect(r.total).toBe(90);
    expect(r.rules.filter((x) => !x.pass).map((x) => x.id)).toEqual(['example']);
  });
  it('a complete prompt scores 100', () => {
    expect(scoreParts(full).total).toBe(100);
  });
  it('clearing context removes exactly 20 points', () => {
    expect(scoreParts(full).total - scoreParts({ ...full, context: '' }).total).toBe(20);
  });
  it('thresholds are exact at the boundary', () => {
    const at = (patch: Partial<PromptParts>) => scoreParts({ ...EMPTY_PARTS, ...patch });
    expect(at({ role: 'x'.repeat(11) }).total).toBe(0);
    expect(at({ role: 'x'.repeat(12) }).total).toBe(15);
    expect(at({ task: 'x'.repeat(39) }).total).toBe(0);
    expect(at({ task: 'x'.repeat(40) }).total).toBe(25);
    expect(at({ format: '  ' }).total).toBe(0);
    expect(at({ format: 'Table' }).total).toBe(15);
  });
});

describe('scoreFreeText', () => {
  it('the vague seeded draft loses to the structured one, 20 vs 90', () => {
    expect(scoreFreeText(COMPARE_DEFAULTS.a).total).toBe(20);
    expect(scoreFreeText(COMPARE_DEFAULTS.b).total).toBe(90);
  });
  it('empty text scores 0', () => {
    expect(scoreFreeText('').total).toBe(0);
  });
});

describe('assemblePrompt and verdicts', () => {
  it('assembles labelled parts in order', () => {
    const text = assemblePrompt(full);
    expect(text.startsWith('You are a senior customer support engineer.')).toBe(true);
    expect(text).toContain('Task: Explain how to reset');
    expect(text).toContain('Context: The user is on a phone');
    expect(text).toContain('Format: Numbered steps, maximum 6.');
    expect(text).toContain('Example of a good answer:');
  });
  it('blank parts show the honest placeholder', () => {
    expect(assemblePrompt(EMPTY_PARTS)).toContain('Fill at least the task');
  });
  it('verdict reports points below target and target reached', () => {
    expect(verdictFor(scoreParts(EMPTY_PARTS), 75)).toContain('75 points below your target of 75');
    expect(verdictFor(scoreParts(full), 90)).toContain('Target reached (90)');
    expect(verdictFor(scoreParts(DEFAULT_PARTS), 75)).toContain('1 rule(s) still missing');
  });
  it('compare verdict names the winner and the tie', () => {
    expect(compareVerdict(scoreFreeText(COMPARE_DEFAULTS.a), scoreFreeText(COMPARE_DEFAULTS.b))).toContain('Prompt B wins by 70 points (90 vs 20)');
    expect(compareVerdict(scoreFreeText(''), scoreFreeText(''))).toContain('Tie at 0 / 100');
  });
  it('wordCount ignores extra whitespace', () => {
    expect(wordCount('  one  two\nthree ')).toBe(3);
    expect(wordCount('')).toBe(0);
  });
});

describe('versions diff', () => {
  const version = (parts: PromptParts, score: number): PromptVersion => ({
    id: 'v', label: 'Version 1', when: 'now', parts, text: assemblePrompt(parts), score, diff: '',
  });
  it('first version has no previous diff', () => {
    expect(diffSummary(undefined, version(EMPTY_PARTS, 0))).toBe('First saved version. Score 0 / 100.');
  });
  it('names changed fields and score movement', () => {
    const prev = version(DEMO_VERSION_DRAFTS[0], scoreParts(DEMO_VERSION_DRAFTS[0]).total);
    const cur = version(DEMO_VERSION_DRAFTS[1], scoreParts(DEMO_VERSION_DRAFTS[1]).total);
    const diff = diffSummary(prev, cur);
    expect(diff).toContain('Changed: role, task, context, format, constraints.');
    expect(diff).toContain('score up');
  });
  it('demo version drafts climb in score across three saves', () => {
    const scores = DEMO_VERSION_DRAFTS.map((d) => scoreParts(d).total);
    expect(scores[0]).toBeLessThan(scores[1]);
    expect(scores[1]).toBeLessThan(scores[2]);
    expect(scores[2]).toBe(100);
  });
});

describe('templates', () => {
  it('nine demo templates across six categories', () => {
    expect(TEMPLATES).toHaveLength(9);
    expect(TEMPLATE_CATEGORIES).toEqual(['All', 'Support', 'Marketing', 'Sales', 'Engineering', 'Learning', 'Operations']);
  });
  it('every template scores at least 75 so badges are honest', () => {
    for (const t of TEMPLATES) expect(scoreParts(t.parts).total).toBeGreaterThanOrEqual(75);
  });
  it('search and category filters combine, empty result stays empty', () => {
    expect(filterTemplates(TEMPLATES, 'cafe', 'All').map((t) => t.name)).toEqual(['Cafe Instagram caption']);
    expect(filterTemplates(TEMPLATES, '', 'Marketing')).toHaveLength(2);
    expect(filterTemplates(TEMPLATES, 'cafe', 'Sales')).toHaveLength(0);
    expect(filterTemplates(TEMPLATES, 'zzzz', 'All')).toHaveLength(0);
  });
});
