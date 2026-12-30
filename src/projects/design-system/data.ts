/**
 * Design System Lab demo data.
 *
 * Honesty note: this is a static demo. Sample projects and table rows are
 * seeded demo data and labelled as such in the page. Nothing is sent to a
 * server. Token choices are saved only in the visitor browser.
 */

export interface Tokens {
  accent: string;
  bg: string;
  surface: string;
  ink: string;
  radius: number;
  space: number;
  font: number;
}

export interface Prefs {
  dark: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
}

export type SectionId = 'overview' | 'components' | 'tokens' | 'access' | 'export';

export const SECTIONS: { id: SectionId; label: string; key: string }[] = [
  { id: 'overview', label: 'Overview', key: '1' },
  { id: 'components', label: 'Components', key: '2' },
  { id: 'tokens', label: 'Tokens', key: '3' },
  { id: 'access', label: 'Accessibility', key: '4' },
  { id: 'export', label: 'Export', key: '5' },
];

export const DEFAULT_TOKENS: Tokens = {
  accent: '#c92a1d',
  bg: '#faf6ef',
  surface: '#ffffff',
  ink: '#191b20',
  radius: 16,
  space: 18,
  font: 16,
};

export const DEFAULT_PREFS: Prefs = { dark: false, highContrast: false, reduceMotion: false };

export const PRESETS: { name: string; tokens: Tokens }[] = [
  { name: 'Editorial red', tokens: { accent: '#c92a1d', bg: '#faf6ef', surface: '#ffffff', ink: '#191b20', radius: 16, space: 18, font: 16 } },
  { name: 'Ocean calm', tokens: { accent: '#0e7490', bg: '#f0f7f8', surface: '#ffffff', ink: '#102a30', radius: 20, space: 20, font: 16 } },
  { name: 'Forest', tokens: { accent: '#17634f', bg: '#f4f7f0', surface: '#ffffff', ink: '#1c2a1e', radius: 12, space: 16, font: 16 } },
  { name: 'Sharp mono', tokens: { accent: '#111111', bg: '#ffffff', surface: '#f5f5f5', ink: '#111111', radius: 4, space: 14, font: 15 } },
  { name: 'Soft plum', tokens: { accent: '#7c3aed', bg: '#f7f3fc', surface: '#ffffff', ink: '#241433', radius: 24, space: 22, font: 17 } },
];

export const SURPRISE_ACCENTS = [
  '#c92a1d',
  '#1d4ed8',
  '#17634f',
  '#7c3aed',
  '#b45309',
  '#0f766e',
  '#be185d',
  '#334155',
];

export interface DemoProject {
  name: string;
  type: string;
  status: 'Live' | 'In review' | 'Draft';
}

/** Seeded sample rows for the filterable table. Demo data, not real clients. */
export const DEMO_PROJECTS: DemoProject[] = [
  { name: 'Sunrise Cafe', type: 'Cafe', status: 'Live' },
  { name: 'Thread and Co', type: 'Clothing', status: 'In review' },
  { name: 'City Clinic', type: 'Clinic', status: 'Draft' },
  { name: 'Brew Bar', type: 'Bar', status: 'Live' },
  { name: 'Fit Studio', type: 'Gym', status: 'In review' },
  { name: 'Book Nook', type: 'Retail', status: 'Draft' },
];

export const COMPONENT_FAMILIES = [
  'Buttons',
  'Cards',
  'Inputs',
  'Badges',
  'Alerts',
  'Modal',
  'Tabs',
  'Table',
  'Form',
];
