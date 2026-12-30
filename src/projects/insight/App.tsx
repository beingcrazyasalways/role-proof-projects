'use client';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, PageShell, ProjectHeader } from '@/components/shared/ui';
import { copyText, download, useLocalStorage } from '@/lib/hooks';
import {
  CATEGORIES,
  DEMO_ROWS,
  METRICS,
  RANGES,
  type Category,
  type CategoryFilter,
  type Drilldown,
  type MetricKey,
  type RangeMonths,
} from './data';
import {
  buildCsv,
  buildSeries,
  buildSummary,
  categoryShare,
  computeInsights,
  computeKpis,
  filterTableRows,
  paginate,
  periodRows,
  type SortKey,
} from './logic';
import {
  CategoryDonut,
  CumulativeAreaChart,
  DrillTable,
  EmptyTable,
  GroupedBarChart,
  InsightStrip,
  KpiCard,
  SettingsRow,
  Toast,
  TrendLineChart,
  inputClass,
  mutedClass,
  panelClass,
} from './components';

interface Settings {
  theme: 'dark' | 'light';
  compare: boolean;
  animate: boolean;
  compact: boolean;
  range: RangeMonths;
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  compare: true,
  animate: true,
  compact: false,
  range: 6,
};

export default function App() {
  const [settings, setSettings] = useLocalStorage<Settings>(
    'insight-dashboard-settings-v2',
    DEFAULT_SETTINGS,
  );
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [metric, setMetric] = useState<MetricKey>('enquiries');
  const [query, setQuery] = useState('');
  const [drill, setDrill] = useState<Drilldown | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('mi');
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const light = settings.theme === 'light';
  const range = settings.range;
  const animate = settings.animate && !reducedMotion;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const update = (patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch }));

  /* One filtered dataset drives KPIs, charts, insights and the table. */
  const cur = useMemo(() => periodRows(DEMO_ROWS, range, 0, category), [range, category]);
  const prev = useMemo(() => periodRows(DEMO_ROWS, range, 1, category), [range, category]);
  const series = useMemo(
    () => buildSeries(DEMO_ROWS, cur, prev, range, metric),
    [cur, prev, range, metric],
  );
  const share = useMemo(() => categoryShare(cur, metric), [cur, metric]);
  const kpis = useMemo(
    () => computeKpis(cur, prev, series, metric, range),
    [cur, prev, series, metric, range],
  );
  const insights = useMemo(
    () => computeInsights(cur, prev, series, metric, range, settings.compare),
    [cur, prev, series, metric, range, settings.compare],
  );
  const tableRows = useMemo(
    () => filterTableRows(cur, drill, query, sortKey, sortDir),
    [cur, drill, query, sortKey, sortDir],
  );
  const pageData = paginate(tableRows, page, settings.compact ? 8 : 12);

  const toggleDrill = (next: Drilldown) => {
    const same =
      drill !== null &&
      drill.type === next.type &&
      ((next.type === 'month' && drill.type === 'month' && drill.mi === next.mi) ||
        (next.type === 'cat' && drill.type === 'cat' && drill.cat === next.cat));
    if (same) {
      setDrill(null);
      setToast('Drilldown cleared.');
    } else {
      setDrill(next);
      setToast(
        `Drilled into ${next.type === 'month' ? next.label : next.cat}. Table updated below.`,
      );
    }
    setPage(1);
  };

  const resetFilters = () => {
    setCategory('all');
    setQuery('');
    setDrill(null);
    setPage(1);
    setToast('Filters reset. Showing all demo categories.');
  };

  const exportCsv = () => {
    if (tableRows.length === 0) {
      setToast('No rows to export with the current filters.');
      return;
    }
    download('insight-demo-data.csv', buildCsv(tableRows), 'text/csv');
    setToast(`CSV downloaded: ${tableRows.length} demo rows.`);
  };

  const copySummary = async () => {
    const ok = await copyText(
      buildSummary({ category, range, metric, cur, prev, compare: settings.compare }),
    );
    setToast(ok ? 'Summary copied.' : 'Copy failed in this browser. Use Export CSV instead.');
  };

  const onSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 1 ? -1 : 1));
    } else {
      setSortKey(key);
      setSortDir(key === 'cat' ? 1 : -1);
    }
  };

  const labelCls = `text-[11px] font-extrabold uppercase tracking-wider ${mutedClass(light)}`;

  return (
    <PageShell wide>
      <ProjectHeader
        kicker="Frontend demo"
        title="Insight Dashboard"
        blurb="Four Recharts charts, period comparison and a drilldown table, all driven by one filtered dataset. No backend, no tracking, demo data labelled everywhere."
        badge="DEMO DATA"
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          variant="ghost"
          onClick={() => update({ theme: light ? 'dark' : 'light' })}
          aria-label={light ? 'Switch dashboard panel to dark theme' : 'Switch dashboard panel to light theme'}
        >
          {light ? 'Switch to dark' : 'Switch to light'}
        </Button>
        <Button variant="ghost" onClick={copySummary}>
          Copy summary
        </Button>
        <Button variant="primary" onClick={exportCsv}>
          Export CSV
        </Button>
      </div>

      <div
        className={`space-y-4 rounded-3xl p-3 ring-1 transition-colors sm:p-5 ${
          light ? 'bg-[#eef2f6] text-zinc-900 ring-zinc-300' : 'bg-[#0c1118] text-zinc-100 ring-[#26344a]'
        }`}
      >
        <div className={`${panelClass(light)} border border-dashed !border-amber-500/70 text-sm leading-relaxed`}>
          <span className="mr-2 text-xs font-extrabold uppercase tracking-wider text-amber-500">
            Demo data
          </span>
          <span className={mutedClass(light)}>
            Every number on this page is sample data generated from a fixed formula, covering the
            last 24 months. It is not a real business, not live analytics and not connected to any
            account. Filters, deltas and exports all run locally in your browser.
          </span>
        </div>

        <section className={panelClass(light)} aria-label="Dashboard controls">
          <p className={labelCls}>Category, range and metric</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="flex min-w-[160px] flex-1 flex-col gap-1.5 sm:max-w-[220px]">
              <span className={labelCls}>Category</span>
              <select
                aria-label="Category filter"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as CategoryFilter);
                  setPage(1);
                }}
                className={inputClass(light)}
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1.5">
              <span className={labelCls}>Range</span>
              <div
                role="group"
                aria-label="Date range"
                className={`flex gap-1 rounded-xl p-1 ring-1 ${light ? 'bg-zinc-100 ring-zinc-300' : 'bg-[#182231] ring-[#26344a]'}`}
              >
                {RANGES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={range === r}
                    onClick={() => {
                      update({ range: r });
                      setDrill(null);
                      setPage(1);
                    }}
                    className={`min-h-11 rounded-lg px-3 py-2 text-sm font-semibold transition sm:px-4 ${
                      range === r
                        ? light
                          ? 'bg-[#0b86a0] text-white'
                          : 'bg-[#4fc8dc] text-[#06222a]'
                        : mutedClass(light)
                    }`}
                  >
                    {r} months
                  </button>
                ))}
              </div>
            </div>

            <label className="flex min-w-[180px] flex-1 flex-col gap-1.5 sm:max-w-[260px]">
              <span className={labelCls}>Metric</span>
              <select
                aria-label="Chart metric"
                value={metric}
                onChange={(e) => setMetric(e.target.value as MetricKey)}
                className={inputClass(light)}
              >
                {(Object.keys(METRICS) as MetricKey[]).map((key) => (
                  <option key={key} value={key}>
                    Metric: {METRICS[key].label.toLowerCase()}
                    {key === 'revenue' ? ' rupees' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={settings.compare}
                onChange={(e) => update({ compare: e.target.checked })}
                aria-label="Compare with previous period"
                className="h-6 w-6 accent-cyan-500"
              />
              Compare with previous period
            </label>

            <label className="flex min-w-[200px] flex-1 flex-col gap-1.5">
              <span className={labelCls}>Search table</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search the table, for example AI or Jan"
                aria-label="Search table rows"
                className={inputClass(light)}
              />
            </label>
          </div>

          {drill ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone="blue">
                Drilldown: {drill.type === 'month' ? drill.label : `${drill.cat} category`}
              </Badge>
              <Button
                variant="ghost"
                onClick={() => {
                  setDrill(null);
                  setPage(1);
                }}
              >
                Clear drilldown
              </Button>
            </div>
          ) : null}
        </section>

        <section aria-label="Key numbers, demo data" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
          {kpis.map((kpi) => (
            <KpiCard key={kpi.label} kpi={kpi} compare={settings.compare} range={range} light={light} />
          ))}
        </section>

        <InsightStrip insights={insights} light={light} />

        <div className="grid gap-4 lg:grid-cols-2">
          <GroupedBarChart
            series={series}
            metric={metric}
            compare={settings.compare}
            animate={animate}
            light={light}
            drillMi={drill?.type === 'month' ? drill.mi : null}
            onDrillMonth={(mi, label) => toggleDrill({ type: 'month', mi, label })}
          />
          <TrendLineChart
            series={series}
            metric={metric}
            compare={settings.compare}
            animate={animate}
            light={light}
            drillMi={drill?.type === 'month' ? drill.mi : null}
            onDrillMonth={(mi, label) => toggleDrill({ type: 'month', mi, label })}
          />
          <CategoryDonut
            share={share}
            metric={metric}
            animate={animate}
            light={light}
            drillCat={drill?.type === 'cat' ? drill.cat : null}
            onDrillCat={(cat: Category) => toggleDrill({ type: 'cat', cat })}
          />
          <CumulativeAreaChart
            series={series}
            metric={metric}
            compare={settings.compare}
            animate={animate}
            light={light}
          />
        </div>

        <section className={panelClass(light)} aria-label="Drilldown table, demo data">
          <div className="flex flex-wrap items-start gap-3">
            <div>
              <h2 className="text-lg font-bold">Drilldown table (demo)</h2>
              <p className={`mt-1 text-[13px] leading-relaxed ${mutedClass(light)}`} aria-live="polite">
                {tableRows.length} demo rows match the current filters
                {drill
                  ? ` and the ${drill.type === 'month' ? drill.label : drill.cat} drilldown`
                  : ''}
                . Tap a column heading to sort. Export downloads exactly these rows.
              </p>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button variant="ghost" onClick={resetFilters}>
                Reset all filters
              </Button>
              <Button variant="primary" onClick={exportCsv}>
                Export these rows as CSV
              </Button>
            </div>
          </div>

          {tableRows.length === 0 ? (
            <EmptyTable onReset={resetFilters} light={light} />
          ) : (
            <>
              <DrillTable rows={pageData.rows} sortKey={sortKey} sortDir={sortDir} onSort={onSort} light={light} />
              <div className={`mt-3 flex flex-wrap items-center justify-end gap-2 text-sm ${mutedClass(light)}`}>
                <span aria-live="polite">
                  Page {pageData.page} of {pageData.pages} ({tableRows.length} rows)
                </span>
                <Button variant="ghost" disabled={pageData.page <= 1} onClick={() => setPage(pageData.page - 1)}>
                  Previous
                </Button>
                <Button
                  variant="ghost"
                  disabled={pageData.page >= pageData.pages}
                  onClick={() => setPage(pageData.page + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className={panelClass(light)} aria-label="Settings">
            <h2 className="text-lg font-bold">Settings</h2>
            <p className={`mt-1 text-[13px] ${mutedClass(light)}`}>
              Saved in this browser only, and restored on reload.
            </p>
            <div className="mt-2">
              <SettingsRow
                label="Dark theme"
                hint="Light theme is easier in bright rooms and prints better."
                checked={!light}
                onChange={(v) => update({ theme: v ? 'dark' : 'light' })}
                light={light}
              />
              <SettingsRow
                label="Show previous period"
                hint="Turn off for a clean current period only view."
                checked={settings.compare}
                onChange={(v) => update({ compare: v })}
                light={light}
              />
              <SettingsRow
                label="Animate charts"
                hint={
                  reducedMotion
                    ? 'Your system asks for reduced motion, so chart animation stays off.'
                    : 'Bars and lines draw in. Respects reduced motion automatically.'
                }
                checked={settings.animate}
                onChange={(v) => update({ animate: v })}
                light={light}
              />
              <SettingsRow
                label="Compact table"
                hint="Show 8 rows per page instead of 12."
                checked={settings.compact}
                onChange={(v) => {
                  update({ compact: v });
                  setPage(1);
                }}
                light={light}
              />
            </div>
          </section>

          <section className={panelClass(light)} aria-label="How it is built">
            <h2 className="text-lg font-bold">How it is built</h2>
            <p className={`mt-2 text-sm leading-relaxed ${mutedClass(light)}`}>
              React, TypeScript, Tailwind and Recharts. One pure function,{' '}
              <code className={`rounded px-1.5 py-0.5 text-[13px] ring-1 ${light ? 'bg-zinc-100 ring-zinc-300' : 'bg-[#182231] ring-[#26344a]'}`}>
                periodRows()
              </code>
              , feeds the KPI cards, all four charts, the insights and the table, which is why every
              number always agrees. In production that function would call an analytics API with the
              same filter shape: category, range, metric, compare. No such API exists behind this
              demo, and this page does not claim one.
            </p>
            <p className={`mt-2 text-sm leading-relaxed ${mutedClass(light)}`}>
              Exports are generated locally as a CSV file with a Data_type column set to demo.
              Nothing is uploaded anywhere.
            </p>
          </section>
        </div>
      </div>

      <Toast message={toast} />
    </PageShell>
  );
}
