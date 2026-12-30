import { describe, expect, it } from 'vitest';
import { buildDemoData, CATEGORIES } from './data';
import {
  buildCsv,
  buildSeries,
  buildSummary,
  categoryShare,
  computeInsights,
  computeKpis,
  deltaPct,
  deltaTone,
  filterTableRows,
  formatShort,
  paginate,
  periodRows,
  sumRows,
} from './logic';

const rows = buildDemoData(new Date(2026, 11, 30));

describe('demo dataset', () => {
  it('has 24 months times 4 categories, deterministically', () => {
    expect(rows).toHaveLength(96);
    expect(new Set(rows.map((r) => r.mi)).size).toBe(24);
    expect(new Set(rows.map((r) => r.cat))).toEqual(new Set(CATEGORIES));
    expect(buildDemoData(new Date(2026, 11, 30))).toEqual(rows);
    expect(rows.every((r) => r.enquiries >= 6 && r.conversions >= 1)).toBe(true);
  });
});

describe('period slicing and aggregation', () => {
  it('current and previous periods are equal, adjacent and non-overlapping', () => {
    const cur = periodRows(rows, 6, 0, 'all');
    const prev = periodRows(rows, 6, 1, 'all');
    expect(cur).toHaveLength(24);
    expect(prev).toHaveLength(24);
    expect(Math.min(...cur.map((r) => r.mi))).toBe(18);
    expect(Math.max(...prev.map((r) => r.mi))).toBe(17);
  });

  it('category filter narrows both periods to one category', () => {
    const cur = periodRows(rows, 3, 0, 'AI');
    expect(cur).toHaveLength(3);
    expect(cur.every((r) => r.cat === 'AI')).toBe(true);
  });

  it('series aligns current with previous and accumulates', () => {
    const cur = periodRows(rows, 6, 0, 'all');
    const prev = periodRows(rows, 6, 1, 'all');
    const series = buildSeries(rows, cur, prev, 6, 'enquiries');
    expect(series).toHaveLength(6);
    expect(series.reduce((a, p) => a + p.value, 0)).toBe(sumRows(cur, 'enquiries'));
    expect(series.reduce((a, p) => a + p.previous, 0)).toBe(sumRows(prev, 'enquiries'));
    expect(series[5].cumulative).toBe(sumRows(cur, 'enquiries'));
    expect(series[5].previousCumulative).toBe(sumRows(prev, 'enquiries'));
    for (let i = 1; i < series.length; i++) {
      expect(series[i].cumulative).toBeGreaterThan(series[i - 1].cumulative);
    }
  });

  it('category share percentages add up to 100', () => {
    const share = categoryShare(periodRows(rows, 12, 0, 'all'), 'revenue');
    expect(share).toHaveLength(4);
    expect(share.reduce((a, s) => a + s.pct, 0)).toBeCloseTo(100, 6);
    expect(share[0].value).toBeGreaterThanOrEqual(share[3].value);
  });
});

describe('deltas', () => {
  it('computes percent change and guards a zero base', () => {
    expect(deltaPct(110, 100)).toBeCloseTo(10);
    expect(deltaPct(90, 100)).toBeCloseTo(-10);
    expect(deltaPct(5, 0)).toBeNull();
  });

  it('treats lower response time as good and flat as flat', () => {
    expect(deltaTone(-12, true)).toBe('good');
    expect(deltaTone(12, true)).toBe('bad');
    expect(deltaTone(12)).toBe('good');
    expect(deltaTone(0.01)).toBe('flat');
    expect(deltaTone(null)).toBe('none');
  });
});

describe('kpis and insights', () => {
  const cur = periodRows(rows, 6, 0, 'all');
  const prev = periodRows(rows, 6, 1, 'all');
  const series = buildSeries(rows, cur, prev, 6, 'enquiries');

  it('builds five labelled demo KPI cards with deltas', () => {
    const kpis = computeKpis(cur, prev, series, 'enquiries', 6);
    expect(kpis).toHaveLength(5);
    expect(kpis.every((k) => k.label.includes('(demo)'))).toBe(true);
    expect(kpis[3].lowerIsBetter).toBe(true);
    expect(kpis[0].delta).not.toBeNull();
  });

  it('insights are computed from the same filter and labelled demo', () => {
    const insights = computeInsights(cur, prev, series, 'enquiries', 6, true);
    expect(insights).toHaveLength(4);
    expect(insights.every((i) => i.title.includes('(demo)'))).toBe(true);
    expect(insights[0].body).toMatch(/up|down/);
    const off = computeInsights(cur, prev, series, 'enquiries', 6, false);
    expect(off[0].body).toContain('Comparison is off');
  });
});

describe('table filtering, sorting, pagination', () => {
  const cur = periodRows(rows, 6, 0, 'all');

  it('drilldown by month and by category narrows rows', () => {
    const mi = Math.max(...cur.map((r) => r.mi));
    expect(filterTableRows(cur, { type: 'month', mi, label: 'x' }, '', 'mi', 1)).toHaveLength(4);
    expect(filterTableRows(cur, { type: 'cat', cat: 'Web' }, '', 'mi', 1)).toHaveLength(6);
  });

  it('search matches month or category, empty result stays empty', () => {
    expect(filterTableRows(cur, null, 'referral', 'mi', 1)).toHaveLength(6);
    expect(filterTableRows(cur, null, 'no-such-thing', 'mi', 1)).toHaveLength(0);
  });

  it('sorts numerically both ways', () => {
    const desc = filterTableRows(cur, null, '', 'revenue', -1);
    const asc = filterTableRows(cur, null, '', 'revenue', 1);
    expect(desc[0].revenue).toBeGreaterThanOrEqual(desc[desc.length - 1].revenue);
    expect(asc[0].revenue).toBeLessThanOrEqual(asc[asc.length - 1].revenue);
  });

  it('paginates and clamps out of range pages', () => {
    expect(paginate(cur, 1, 12).rows).toHaveLength(12);
    expect(paginate(cur, 99, 12).page).toBe(2);
    expect(paginate(cur, 0, 8).page).toBe(1);
    expect(paginate([], 3, 12)).toEqual({ page: 1, pages: 1, rows: [] });
  });
});

describe('export and copy', () => {
  it('CSV labels every row Data_type demo', () => {
    const cur = periodRows(rows, 3, 0, 'Web');
    const csv = buildCsv(cur);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('Data_type');
    expect(lines).toHaveLength(cur.length + 1);
    expect(lines.slice(1).every((l) => l.endsWith(',demo'))).toBe(true);
  });

  it('summary carries the demo note and comparison line', () => {
    const text = buildSummary({
      category: 'all',
      range: 6,
      metric: 'enquiries',
      cur: periodRows(rows, 6, 0, 'all'),
      prev: periodRows(rows, 6, 1, 'all'),
      compare: true,
    });
    expect(text).toContain('demo summary');
    expect(text).toContain('Previous period:');
    expect(text).toContain('all numbers are demo data');
    expect(text).not.toContain('\u2014');
  });

  it('formats short numbers for axes and KPI values', () => {
    expect(formatShort(950)).toBe('950');
    expect(formatShort(1500)).toBe('1.5k');
    expect(formatShort(200000)).toBe('2L');
  });
});
