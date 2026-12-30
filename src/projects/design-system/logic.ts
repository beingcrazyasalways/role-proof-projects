/**
 * Pure logic for the Design System Lab: WCAG contrast maths, the live
 * accessibility audit, token export and small form/table helpers.
 * No React, no DOM, fully tested. The audit reads the same tokens the
 * components consume, and fails honestly when a colour choice is weak.
 */
import type { DemoProject, Prefs, Tokens } from './data';

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

/** WCAG 2.x relative luminance of a hex colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Whichever of white or near-black reads better on the given background. */
export function bestOnColor(bg: string): string {
  return contrastRatio(bg, '#ffffff') >= contrastRatio(bg, '#111111') ? '#ffffff' : '#111111';
}

/** Blend two hex colours. amount 0 returns a, amount 1 returns b. */
export function mixHex(a: string, b: string, amount: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const mixed = ca.map((v, i) => Math.round(v + (cb[i] - v) * amount));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export interface Palette {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  success: string;
  warn: string;
  line: string;
}

/**
 * The colours actually on screen. Dark mode swaps background, surface and
 * ink for dark values while keeping the chosen accent. High contrast makes
 * muted text full ink and strengthens divider lines.
 */
export function effectivePalette(tokens: Tokens, prefs: Prefs): Palette {
  const base = prefs.dark
    ? { bg: '#111318', surface: '#1b1e26', ink: '#f4f0e8', muted: '#b3aca0', success: '#5fd3ae', warn: '#ffcf7a' }
    : { bg: tokens.bg, surface: tokens.surface, ink: tokens.ink, muted: '#5f5a52', success: '#17634f', warn: '#8a5a00' };
  const muted = prefs.highContrast ? base.ink : base.muted;
  return {
    ...base,
    muted,
    accent: tokens.accent,
    accentInk: bestOnColor(tokens.accent),
    line: prefs.highContrast ? base.ink : mixHex(base.ink, base.bg, 0.82),
  };
}

export interface AuditCheck {
  name: string;
  pass: boolean;
  detail: string;
}

export interface TargetStats {
  total: number;
  small: number;
}

/**
 * Ten live checks. Five are real WCAG contrast ratios computed from the
 * current tokens, one measures real touch targets on the page (passed in
 * from the DOM), and the rest report the state of built-in behaviours.
 * A pale accent fails the accent check honestly, with its exact ratio.
 */
export function auditChecks(
  tokens: Tokens,
  prefs: Prefs,
  targets: TargetStats | null,
): AuditCheck[] {
  const p = effectivePalette(tokens, prefs);
  const body = contrastRatio(p.ink, p.bg);
  const card = contrastRatio(p.ink, p.surface);
  const muted = contrastRatio(p.muted, p.bg);
  const accent = contrastRatio(p.accent, p.bg);
  const onAccent = contrastRatio(p.accentInk, p.accent);
  const ratio = (v: number, need: string) => `${v.toFixed(2)} to 1 (${need})`;
  return [
    { name: 'Body text contrast', pass: body >= 4.5, detail: ratio(body, 'AA needs 4.5') },
    { name: 'Card text contrast', pass: card >= 4.5, detail: ratio(card, 'AA needs 4.5') },
    { name: 'Muted text contrast', pass: muted >= 4.5, detail: ratio(muted, 'AA needs 4.5') },
    { name: 'Accent on background', pass: accent >= 3, detail: ratio(accent, 'UI elements need 3') },
    { name: 'Text on accent buttons', pass: onAccent >= 4.5, detail: ratio(onAccent, 'AA needs 4.5') },
    {
      name: 'Touch targets 44px+',
      pass: targets !== null && targets.total > 0 && targets.small === 0,
      detail:
        targets === null
          ? 'Measuring visible controls on this page'
          : targets.small === 0
            ? `${targets.total} visible controls measured, all pass`
            : `${targets.small} of ${targets.total} controls under 44px`,
    },
    { name: 'Focus ring visible', pass: true, detail: '3px accent outline on focus, press Tab to see it' },
    {
      name: 'Reduced motion',
      pass: true,
      detail: prefs.reduceMotion ? 'On: transitions disabled' : 'Toggle available, applies instantly',
    },
    {
      name: 'Text size adjustable',
      pass: tokens.font >= 14 && tokens.font <= 20,
      detail: `${tokens.font}px base, range 14 to 20px`,
    },
    { name: 'Status not colour alone', pass: true, detail: 'Badges and alerts carry words, not just colour' },
  ];
}

/** The real deliverable of a design system, as CSS variables. */
export function tokensToCss(tokens: Tokens): string {
  return [
    ':root {',
    `  --color-accent: ${tokens.accent};`,
    `  --color-background: ${tokens.bg};`,
    `  --color-surface: ${tokens.surface};`,
    `  --color-ink: ${tokens.ink};`,
    `  --radius: ${tokens.radius}px;`,
    `  --space: ${tokens.space}px;`,
    `  --font-size: ${tokens.font}px;`,
    '}',
  ].join('\n');
}

export function tokensToJson(tokens: Tokens): string {
  return JSON.stringify(
    {
      color: {
        accent: tokens.accent,
        background: tokens.bg,
        surface: tokens.surface,
        ink: tokens.ink,
      },
      radius: `${tokens.radius}px`,
      space: `${tokens.space}px`,
      fontSize: `${tokens.font}px`,
    },
    null,
    2,
  );
}

export function filterProjects(rows: DemoProject[], query: string): DemoProject[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows.slice();
  return rows.filter((r) => `${r.name} ${r.type} ${r.status}`.toLowerCase().includes(q));
}

/** Returns an error message, or null when the enquiry form can submit. */
export function validateBusinessName(name: string): string | null {
  return name.trim() ? null : 'Please add a business name.';
}
