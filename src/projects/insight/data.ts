/**
 * Insight Dashboard demo dataset.
 *
 * Honesty note: every number is demo data. The dataset is generated from a
 * fixed formula (24 months, 4 categories), so it shows the same sample
 * numbers on every visit. It is not a real business, not live analytics and
 * not connected to any account. Nothing is uploaded anywhere.
 */

export type Category = 'Web' | 'AI' | 'Support' | 'Referral';
export type CategoryFilter = Category | 'all';
export type MetricKey = 'enquiries' | 'conversions' | 'revenue';
export type RangeMonths = 3 | 6 | 12;

export interface DemoRow {
  /** Month index 0 to 23, oldest first. */
  mi: number;
  month: string;
  monthFull: string;
  monthShort: string;
  cat: Category;
  enquiries: number;
  conversions: number;
  revenue: number;
  responseHrs: number;
  satisfaction: number;
}

export type Drilldown =
  | { type: 'month'; mi: number; label: string }
  | { type: 'cat'; cat: Category };

export const TOTAL_MONTHS = 24;
export const CATEGORIES: Category[] = ['Web', 'AI', 'Support', 'Referral'];
export const RANGES: RangeMonths[] = [3, 6, 12];

export const CAT_COLORS: Record<Category, string> = {
  Web: '#4fc8dc',
  AI: '#a78bfa',
  Support: '#ffb454',
  Referral: '#3ecf8e',
};

export const METRICS: Record<MetricKey, { label: string }> = {
  enquiries: { label: 'Enquiries' },
  conversions: { label: 'Conversions' },
  revenue: { label: 'Revenue (demo)' },
};

/**
 * Deterministic demo dataset: 24 months ending in the current month,
 * 4 categories per month. A fixed formula, not random, so the page shows
 * the same sample numbers on every visit (month labels follow the calendar).
 */
export function buildDemoData(now: Date = new Date()): DemoRow[] {
  const base: Record<Category, number> = { Web: 64, AI: 38, Support: 47, Referral: 22 };
  const growth: Record<Category, number> = { Web: 1.6, AI: 2.6, Support: 0.7, Referral: 1.1 };
  const convRate: Record<Category, number> = { Web: 0.24, AI: 0.31, Support: 0.18, Referral: 0.42 };
  const ticket: Record<Category, number> = { Web: 4200, AI: 6800, Support: 2600, Referral: 5400 };
  const rows: DemoRow[] = [];
  for (let i = 0; i < TOTAL_MONTHS; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - (TOTAL_MONTHS - 1 - i), 1);
    const monthLabel = d.toLocaleDateString('en-IN', { month: 'short' });
    const yearLabel = String(d.getFullYear()).slice(2);
    CATEGORIES.forEach((cat, ci) => {
      const wave = Math.sin((i + ci * 2) * 0.85) * 9 + ((i * 7 + ci * 11) % 13) - 6;
      const enquiries = Math.max(6, Math.round(base[cat] + growth[cat] * i + wave));
      const conversions = Math.max(
        1,
        Math.round(enquiries * convRate[cat] * (1 + (((i + ci) % 5) - 2) * 0.04)),
      );
      rows.push({
        mi: i,
        month: monthLabel,
        monthFull: `${monthLabel} ${d.getFullYear()}`,
        monthShort: `${monthLabel} '${yearLabel}`,
        cat,
        enquiries,
        conversions,
        revenue: conversions * ticket[cat],
        responseHrs: Math.round((9 - i * 0.14 + ci * 1.3 + ((i + ci) % 4)) * 10) / 10,
        satisfaction: Math.min(98, Math.round(81 + i * 0.45 + ci * 1.6 + ((i * 3 + ci) % 5))),
      });
    });
  }
  return rows;
}

export const DEMO_ROWS: DemoRow[] = buildDemoData();
