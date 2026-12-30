/**
 * Pure logic for the Insight Dashboard. One filtered dataset feeds the KPI
 * cards, all four charts, the insights strip and the table, which is why
 * every number always agrees with itself. No React, no DOM, fully tested.
 */
import {
  CATEGORIES,
  CAT_COLORS,
  METRICS,
  TOTAL_MONTHS,
  type Category,
  type CategoryFilter,
  type DemoRow,
  type Drilldown,
  type MetricKey,
  type RangeMonths,
} from './data';

export type NumericKey = 'enquiries' | 'conversions' | 'revenue' | 'responseHrs' | 'satisfaction';
export type SortKey = 'mi' | 'cat' | NumericKey;
export type DeltaTone = 'good' | 'bad' | 'flat' | 'none';

export const sumRows = (rows: DemoRow[], key: NumericKey): number =>
  rows.reduce((a, r) => a + r[key], 0);

const avgRows = (rows: DemoRow[], key: NumericKey): number =>
  rows.length ? sumRows(rows, key) / rows.length : 0;

/** Percent change versus the previous period, or null when there is no base. */
export function deltaPct(cur: number, prev: number): number | null {
  if (!prev) return null;
  return ((cur - prev) / prev) * 100;
}

/** Response time is the one KPI where lower is better. */
export function deltaTone(delta: number | null, lowerIsBetter = false): DeltaTone {
  if (delta === null) return 'none';
  if (Math.abs(delta) < 0.05) return 'flat';
  const good = lowerIsBetter ? delta < 0 : delta > 0;
  return good ? 'good' : 'bad';
}

/**
 * Current period (offset 0) is the last `range` months of the 24 month demo
 * set. Previous period (offset 1) is the equal `range` months before that.
 */
export function periodRows(
  rows: DemoRow[],
  range: RangeMonths,
  offset: 0 | 1,
  category: CategoryFilter,
): DemoRow[] {
  const end = TOTAL_MONTHS - offset * range;
  const start = end - range;
  return rows.filter(
    (r) => r.mi >= start && r.mi < end && (category === 'all' || r.cat === category),
  );
}

export interface SeriesPoint {
  mi: number;
  label: string;
  full: string;
  value: number;
  previous: number;
  cumulative: number;
  previousCumulative: number;
}

/** Monthly totals for the current period, with the previous period aligned. */
export function buildSeries(
  allRows: DemoRow[],
  cur: DemoRow[],
  prev: DemoRow[],
  range: RangeMonths,
  metric: MetricKey,
): SeriesPoint[] {
  const start = TOTAL_MONTHS - range;
  const prevStart = TOTAL_MONTHS - range * 2;
  let running = 0;
  let prevRunning = 0;
  const out: SeriesPoint[] = [];
  for (let i = 0; i < range; i++) {
    const mi = start + i;
    const prevMi = prevStart + i;
    const sample = allRows.find((r) => r.mi === mi);
    const value = cur.filter((r) => r.mi === mi).reduce((a, r) => a + r[metric], 0);
    const previous = prev.filter((r) => r.mi === prevMi).reduce((a, r) => a + r[metric], 0);
    running += value;
    prevRunning += previous;
    out.push({
      mi,
      label: sample ? sample.month : '',
      full: sample ? sample.monthFull : '',
      value,
      previous,
      cumulative: running,
      previousCumulative: prevRunning,
    });
  }
  return out;
}

export interface CategoryShare {
  cat: Category;
  value: number;
  pct: number;
  color: string;
}

/** Category share of the selected metric, largest first, empty ones dropped. */
export function categoryShare(rows: DemoRow[], metric: MetricKey): CategoryShare[] {
  const totals = CATEGORIES.map((cat) => ({
    cat,
    value: rows.filter((r) => r.cat === cat).reduce((a, r) => a + r[metric], 0),
  })).filter((x) => x.value > 0);
  const total = totals.reduce((a, x) => a + x.value, 0);
  return totals
    .map((x) => ({
      cat: x.cat,
      value: x.value,
      pct: total ? (x.value / total) * 100 : 0,
      color: CAT_COLORS[x.cat],
    }))
    .sort((a, b) => b.value - a.value);
}

export interface Kpi {
  label: string;
  value: string;
  note: string;
  delta: number | null;
  lowerIsBetter?: boolean;
}

export const formatInt = (v: number): string => Math.round(v).toLocaleString('en-IN');

export const formatShort = (v: number): string =>
  v >= 100000
    ? `${(v / 100000).toFixed(1).replace(/\.0$/, '')}L`
    : v >= 1000
      ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
      : String(Math.round(v));

export const formatMetric = (metric: MetricKey, v: number): string =>
  metric === 'revenue' ? `Rs ${formatInt(v)}` : formatInt(v);

/** The five KPI cards, each with its delta against the previous period. */
export function computeKpis(
  cur: DemoRow[],
  prev: DemoRow[],
  series: SeriesPoint[],
  metric: MetricKey,
  range: RangeMonths,
): Kpi[] {
  const enq = sumRows(cur, 'enquiries');
  const enqP = sumRows(prev, 'enquiries');
  const conv = sumRows(cur, 'conversions');
  const convP = sumRows(prev, 'conversions');
  const rev = sumRows(cur, 'revenue');
  const revP = sumRows(prev, 'revenue');
  const rate = enq ? (conv / enq) * 100 : 0;
  const rateP = enqP ? (convP / enqP) * 100 : 0;
  const resp = avgRows(cur, 'responseHrs');
  const respP = avgRows(prev, 'responseHrs');
  const sat = avgRows(cur, 'satisfaction');
  const satP = avgRows(prev, 'satisfaction');
  const best = series.reduce<SeriesPoint | null>(
    (a, d) => (a === null || d.value > a.value ? d : a),
    null,
  );
  return [
    {
      label: 'Enquiries (demo)',
      value: formatInt(enq),
      note: `Last ${range} months, current filter`,
      delta: deltaPct(enq, enqP),
    },
    {
      label: 'Conversion rate (demo)',
      value: `${rate.toFixed(1)}%`,
      note: `${formatInt(conv)} conversions from ${formatInt(enq)} enquiries`,
      delta: deltaPct(rate, rateP),
    },
    {
      label: 'Revenue (demo)',
      value: `Rs ${formatShort(rev)}`,
      note: 'Sample rupees, not real income',
      delta: deltaPct(rev, revP),
    },
    {
      label: 'Avg first response (demo)',
      value: `${resp.toFixed(1)} hrs`,
      note: 'Lower is better here',
      delta: deltaPct(resp, respP),
      lowerIsBetter: true,
    },
    {
      label: best ? `Best month: ${best.label} (demo)` : 'Best month (demo)',
      value: best ? formatMetric(metric, best.value) : '-',
      note: best
        ? `${best.full}, by ${METRICS[metric].label.toLowerCase()}. Satisfaction avg ${sat.toFixed(0)}% (demo)`
        : 'No months in this view',
      delta: deltaPct(sat, satP),
    },
  ];
}

export interface Insight {
  title: string;
  body: string;
}

/** Computed insights strip, derived live from the same filtered dataset. */
export function computeInsights(
  cur: DemoRow[],
  prev: DemoRow[],
  series: SeriesPoint[],
  metric: MetricKey,
  range: RangeMonths,
  compare: boolean,
): Insight[] {
  const label = METRICS[metric].label;
  const total = sumRows(cur, metric);
  const totalP = sumRows(prev, metric);
  const d = deltaPct(total, totalP);
  const share = categoryShare(cur, metric);
  const top = share[0];
  const best = series.reduce<SeriesPoint | null>(
    (a, x) => (a === null || x.value > a.value ? x : a),
    null,
  );
  const worst = series.reduce<SeriesPoint | null>(
    (a, x) => (a === null || x.value < a.value ? x : a),
    null,
  );
  const enq = sumRows(cur, 'enquiries');
  const conv = sumRows(cur, 'conversions');
  const rate = enq ? (conv / enq) * 100 : 0;
  return [
    {
      title: 'Period movement (demo)',
      body:
        compare && d !== null
          ? `${label} are ${d >= 0 ? 'up' : 'down'} ${Math.abs(d).toFixed(1)}% versus the previous ${range} months (${formatMetric(metric, total)} vs ${formatMetric(metric, totalP)}).`
          : `Comparison is off. Turn it on to see movement versus the previous ${range} months.`,
    },
    {
      title: 'Top category (demo)',
      body:
        top && total
          ? `${top.cat} leads with ${top.pct.toFixed(1)}% of ${label.toLowerCase()} in this view. Tap its slice in the donut to isolate it.`
          : 'No category has data in this view.',
    },
    {
      title: 'Best and quietest month (demo)',
      body:
        best && worst
          ? `${best.full} was strongest at ${formatMetric(metric, best.value)}. ${worst.full} was quietest at ${formatMetric(metric, worst.value)}.`
          : 'Not enough months in this view.',
    },
    {
      title: 'Conversion health (demo)',
      body: enq
        ? `${formatInt(conv)} of ${formatInt(enq)} enquiries converted, a ${rate.toFixed(1)}% rate in this filter.`
        : 'No enquiries in this filter, so no conversion rate.',
    },
  ];
}

/** Table rows after drilldown, search and sort. Pagination is separate. */
export function filterTableRows(
  cur: DemoRow[],
  drill: Drilldown | null,
  query: string,
  sortKey: SortKey,
  sortDir: 1 | -1,
): DemoRow[] {
  let rows = cur.slice();
  if (drill?.type === 'month') rows = rows.filter((r) => r.mi === drill.mi);
  if (drill?.type === 'cat') rows = rows.filter((r) => r.cat === drill.cat);
  const q = query.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.monthFull} ${r.cat}`.toLowerCase().includes(q));
  rows.sort((a, b) => {
    const va = a[sortKey];
    const vb = b[sortKey];
    const cmp = typeof va === 'string' ? va.localeCompare(String(vb)) : Number(va) - Number(vb);
    return cmp * sortDir || a.mi - b.mi || a.cat.localeCompare(b.cat);
  });
  return rows;
}

export interface Page<T> {
  page: number;
  pages: number;
  rows: T[];
}

export function paginate<T>(rows: T[], page: number, perPage: number): Page<T> {
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const clamped = Math.min(Math.max(1, page), pages);
  return { page: clamped, pages, rows: rows.slice((clamped - 1) * perPage, clamped * perPage) };
}

/** CSV of exactly the filtered rows, labelled demo in every row. */
export function buildCsv(rows: DemoRow[]): string {
  const head =
    'Month,Category,Enquiries,Conversions,Revenue_demo_Rs,Response_hrs,Satisfaction_pct,Data_type';
  const lines = rows.map((r) =>
    [r.monthFull, r.cat, r.enquiries, r.conversions, r.revenue, r.responseHrs, r.satisfaction, 'demo'].join(','),
  );
  return [head, ...lines].join('\n');
}

/** Plain text headline summary for pasting into a message. */
export function buildSummary(args: {
  category: CategoryFilter;
  range: RangeMonths;
  metric: MetricKey;
  cur: DemoRow[];
  prev: DemoRow[];
  compare: boolean;
}): string {
  const { category, range, metric, cur, prev, compare } = args;
  const total = sumRows(cur, metric);
  const totalP = sumRows(prev, metric);
  const d = deltaPct(total, totalP);
  return [
    'Insight Dashboard demo summary',
    `Category: ${category}, range: last ${range} months, metric: ${METRICS[metric].label}`,
    `Current period: ${formatMetric(metric, total)}`,
    compare && d !== null
      ? `Previous period: ${formatMetric(metric, totalP)} (${d >= 0 ? '+' : ''}${d.toFixed(1)}%)`
      : 'Comparison off',
    `Enquiries: ${formatInt(sumRows(cur, 'enquiries'))}, conversions: ${formatInt(sumRows(cur, 'conversions'))}`,
    'Note: all numbers are demo data from a static page.',
  ].join('\n');
}
