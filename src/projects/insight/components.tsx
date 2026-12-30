'use client';
import type { ReactNode } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, DemoBadge, inputCls } from '@/components/shared/ui';
import { CAT_COLORS, METRICS, type Category, type DemoRow, type MetricKey, type RangeMonths } from './data';
import {
  deltaTone,
  formatInt,
  formatMetric,
  formatShort,
  type CategoryShare,
  type Insight,
  type Kpi,
  type SeriesPoint,
  type SortKey,
} from './logic';

/** Panel-level theme helpers. The page shell stays dark; the dashboard
 *  panel itself flips between dark and light, and the choice persists. */
export const panelClass = (light: boolean) =>
  `min-w-0 rounded-2xl p-5 ring-1 ${light ? 'bg-white ring-zinc-200 shadow-sm' : 'bg-[#131b27] ring-[#26344a]'}`;
export const mutedClass = (light: boolean) => (light ? 'text-zinc-600' : 'text-zinc-400');
export const inputClass = (light: boolean) =>
  light
    ? 'min-h-11 w-full rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-900 ring-1 ring-zinc-300 placeholder:text-zinc-500 focus:ring-cyan-600'
    : inputCls;

const chartColors = (light: boolean) => ({
  cyan: light ? '#0b86a0' : '#4fc8dc',
  coral: light ? '#d9483b' : '#ff6b5e',
  grid: light ? '#d7e1ec' : '#26344a',
  tick: light ? '#5b6d80' : '#9db0c5',
  tooltip: light
    ? { background: '#ffffff', border: '1px solid #d7e1ec', borderRadius: 12, color: '#14202e' }
    : { background: '#182231', border: '1px solid #26344a', borderRadius: 12, color: '#edf3fa' },
});

export function DeltaBadge({
  delta,
  lowerIsBetter,
  compare,
  range,
}: {
  delta: number | null;
  lowerIsBetter?: boolean;
  compare: boolean;
  range: RangeMonths;
}) {
  if (!compare) return <Badge>Comparison off</Badge>;
  if (delta === null) return <Badge>No previous data</Badge>;
  const tone = deltaTone(delta, lowerIsBetter);
  const arrow = delta > 0.05 ? '▲' : delta < -0.05 ? '▼' : '●';
  return (
    <Badge tone={tone === 'good' ? 'green' : tone === 'bad' ? 'red' : 'zinc'}>
      {arrow} {Math.abs(delta).toFixed(1)}% vs previous {range} months
    </Badge>
  );
}

export function KpiCard({
  kpi,
  compare,
  range,
  light,
}: {
  kpi: Kpi;
  compare: boolean;
  range: RangeMonths;
  light: boolean;
}) {
  return (
    <article className={`${panelClass(light)} !p-4`}>
      <p className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedClass(light)}`}>
        {kpi.label}
      </p>
      <p className="mt-2 text-3xl font-extrabold leading-none tracking-tight">{kpi.value}</p>
      <p className={`mt-2 text-[13px] leading-snug ${mutedClass(light)}`}>{kpi.note}</p>
      <p className="mt-3">
        <DeltaBadge delta={kpi.delta} lowerIsBetter={kpi.lowerIsBetter} compare={compare} range={range} />
      </p>
    </article>
  );
}

const INSIGHT_COLORS = ['#4fc8dc', '#ff6b5e', '#ffb454', '#3ecf8e'];

export function InsightStrip({ insights, light }: { insights: Insight[]; light: boolean }) {
  return (
    <section aria-label="Computed insights from the demo data" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {insights.map((insight, i) => (
        <article
          key={insight.title}
          className={`${panelClass(light)} !p-4 border-l-4`}
          style={{ borderLeftColor: INSIGHT_COLORS[i % INSIGHT_COLORS.length] }}
        >
          <h3 className="text-sm font-bold">{insight.title}</h3>
          <p className={`mt-1 text-sm leading-relaxed ${mutedClass(light)}`}>{insight.body}</p>
        </article>
      ))}
    </section>
  );
}

function LegendItem({ color, label, dashed = false, faded = false }: { color: string; label: string; dashed?: boolean; faded?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      {dashed ? (
        <span aria-hidden="true" className="inline-block w-5 border-t-[3px] border-dashed" style={{ borderColor: color }} />
      ) : (
        <span
          aria-hidden="true"
          className="inline-block h-3 w-3 rounded"
          style={{ background: color, opacity: faded ? 0.3 : 1 }}
        />
      )}
      {label}
    </span>
  );
}

export function ChartCard({
  title,
  hint,
  light,
  legend,
  children,
}: {
  title: string;
  hint: string;
  light: boolean;
  legend?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={panelClass(light)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <DemoBadge />
      </div>
      <p className={`mt-1 text-[13px] leading-relaxed ${mutedClass(light)}`}>{hint}</p>
      <div className="mt-3">{children}</div>
      {legend ? (
        <div className={`mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] ${mutedClass(light)}`}>{legend}</div>
      ) : null}
    </section>
  );
}

interface ChartProps {
  series: SeriesPoint[];
  metric: MetricKey;
  compare: boolean;
  animate: boolean;
  light: boolean;
}

const axisProps = (light: boolean) => {
  const c = chartColors(light);
  return {
    tick: { fill: c.tick, fontSize: 11 },
    axisLine: { stroke: c.grid },
    tickLine: { stroke: c.grid },
  };
};

const tooltipProps = (metric: MetricKey, light: boolean) => ({
  contentStyle: chartColors(light).tooltip,
  formatter: (value: unknown, name: unknown) =>
    [formatMetric(metric, Number(value ?? 0)), String(name ?? '')] as [string, string],
  labelFormatter: (label: ReactNode, payload: ReadonlyArray<{ payload?: SeriesPoint }>) =>
    payload[0]?.payload?.full ?? label,
});

function drillFromChart(
  series: SeriesPoint[],
  state: { activeTooltipIndex?: unknown },
  onDrillMonth: (mi: number, label: string) => void,
) {
  const idx = state.activeTooltipIndex;
  if (typeof idx === 'number' && series[idx]) onDrillMonth(series[idx].mi, series[idx].full);
}

export function GroupedBarChart({
  series,
  metric,
  compare,
  animate,
  light,
  drillMi,
  onDrillMonth,
}: ChartProps & { drillMi: number | null; onDrillMonth: (mi: number, label: string) => void }) {
  const c = chartColors(light);
  return (
    <ChartCard
      title={`Monthly ${METRICS[metric].label.toLowerCase()} (demo)`}
      hint="Grouped bars: current period solid, previous period faded beside it. Tap a bar, or a month chip below, to drill the table into that month. Tap again to clear."
      light={light}
      legend={
        <>
          <LegendItem color={c.cyan} label="Current period" />
          {compare ? <LegendItem color={c.cyan} faded label="Previous period" /> : null}
        </>
      }
    >
      <div role="img" aria-label="Grouped bar chart of monthly demo values. Use the month chips below or the table for exact values." className="h-[250px] cursor-pointer">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} onClick={(s) => drillFromChart(series, s, onDrillMonth)}>
            <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" {...axisProps(light)} />
            <YAxis width={44} tickFormatter={formatShort} {...axisProps(light)} />
            <Tooltip {...tooltipProps(metric, light)} cursor={{ fill: c.grid, opacity: 0.25 }} />
            {compare ? (
              <Bar dataKey="previous" name="Previous period (demo)" fill={c.cyan} fillOpacity={0.28} radius={[5, 5, 0, 0]} isAnimationActive={animate} />
            ) : null}
            <Bar dataKey="value" name="Current period (demo)" radius={[5, 5, 0, 0]} isAnimationActive={animate}>
              {series.map((p) => (
                <Cell key={p.mi} fill={drillMi === p.mi ? c.coral : c.cyan} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Drill into a month">
        {series.map((p) => (
          <button
            key={p.mi}
            type="button"
            aria-pressed={drillMi === p.mi}
            aria-label={`Drill into ${p.full}, ${formatMetric(metric, p.value)} demo`}
            onClick={() => onDrillMonth(p.mi, p.full)}
            className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${
              drillMi === p.mi
                ? 'bg-[#ff6b5e] text-zinc-950 ring-[#ff6b5e]'
                : light
                  ? 'text-zinc-700 ring-zinc-300 hover:bg-zinc-100'
                  : 'text-zinc-200 ring-zinc-700 hover:bg-zinc-800'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </ChartCard>
  );
}

export function TrendLineChart({
  series,
  metric,
  compare,
  animate,
  light,
  drillMi,
  onDrillMonth,
}: ChartProps & { drillMi: number | null; onDrillMonth: (mi: number, label: string) => void }) {
  const c = chartColors(light);
  return (
    <ChartCard
      title={`${METRICS[metric].label} trend (demo)`}
      hint="Solid line is the current period, dashed coral is the same months one period earlier. Tap near a point to drill into that month."
      light={light}
      legend={
        <>
          <LegendItem color={c.cyan} label="Current" />
          {compare ? <LegendItem color={c.coral} dashed label="Previous" /> : null}
        </>
      }
    >
      <div role="img" aria-label="Line chart of the demo trend. Use the table below for exact values." className="h-[250px] cursor-pointer">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 14, bottom: 0, left: 0 }} onClick={(s) => drillFromChart(series, s, onDrillMonth)}>
            <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" {...axisProps(light)} />
            <YAxis width={44} tickFormatter={formatShort} {...axisProps(light)} />
            <Tooltip {...tooltipProps(metric, light)} />
            {compare ? (
              <Line type="monotone" dataKey="previous" name="Previous period (demo)" stroke={c.coral} strokeWidth={2.5} strokeDasharray="6 5" dot={false} isAnimationActive={animate} />
            ) : null}
            <Line
              type="monotone"
              dataKey="value"
              name="Current period (demo)"
              stroke={c.cyan}
              strokeWidth={3}
              isAnimationActive={animate}
              dot={(props: { cx?: number; cy?: number; payload?: SeriesPoint }) => (
                <circle
                  key={props.payload?.mi}
                  cx={props.cx}
                  cy={props.cy}
                  r={drillMi !== null && props.payload?.mi === drillMi ? 6 : 4.5}
                  fill={drillMi !== null && props.payload?.mi === drillMi ? c.coral : light ? '#ffffff' : '#131b27'}
                  stroke={drillMi !== null && props.payload?.mi === drillMi ? c.coral : c.cyan}
                  strokeWidth={2.5}
                />
              )}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export function CategoryDonut({
  share,
  metric,
  animate,
  light,
  drillCat,
  onDrillCat,
}: {
  share: CategoryShare[];
  metric: MetricKey;
  animate: boolean;
  light: boolean;
  drillCat: Category | null;
  onDrillCat: (cat: Category) => void;
}) {
  const total = share.reduce((a, s) => a + s.value, 0);
  return (
    <ChartCard
      title="Category share (demo)"
      hint="Share of the selected metric in the current period. Tap a slice, or a row on the right, to filter everything to that category."
      light={light}
    >
      {share.length === 0 ? (
        <p className={`py-10 text-center text-sm ${mutedClass(light)}`}>No data for this filter (demo).</p>
      ) : (
        <div className="grid items-center gap-3 sm:grid-cols-2">
          <div role="img" aria-label="Donut chart of category share of demo data." className="relative h-[240px] cursor-pointer">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  contentStyle={chartColors(light).tooltip}
                  formatter={(value: unknown, name: unknown, item: { payload?: CategoryShare }) =>
                    [
                      `${formatMetric(metric, Number(value ?? 0))} (${(item.payload?.pct ?? 0).toFixed(1)}%)`,
                      String(name ?? ''),
                    ] as [string, string]
                  }
                />
                <Pie
                  data={share}
                  dataKey="value"
                  nameKey="cat"
                  innerRadius="62%"
                  outerRadius="88%"
                  paddingAngle={1}
                  stroke={light ? '#ffffff' : '#131b27'}
                  isAnimationActive={animate}
                  onClick={(sector) => {
                    const cat = (sector.payload as CategoryShare | undefined)?.cat;
                    if (cat) onDrillCat(cat);
                  }}
                >
                  {share.map((s) => (
                    <Cell key={s.cat} fill={s.color} fillOpacity={drillCat && drillCat !== s.cat ? 0.25 : 1} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-extrabold">{formatShort(total)}</span>
              <span className={`text-[11px] ${mutedClass(light)}`}>{METRICS[metric].label} (demo)</span>
            </div>
          </div>
          <div className="grid gap-2">
            {share.map((s) => (
              <button
                key={s.cat}
                type="button"
                aria-pressed={drillCat === s.cat}
                aria-label={`Filter to ${s.cat}, ${s.pct.toFixed(1)} percent of demo ${METRICS[metric].label.toLowerCase()}`}
                onClick={() => onDrillCat(s.cat)}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ring-1 transition ${
                  drillCat === s.cat
                    ? 'ring-cyan-400'
                    : light
                      ? 'bg-zinc-50 ring-zinc-200 hover:ring-cyan-600'
                      : 'bg-[#182231] ring-[#26344a] hover:ring-cyan-400'
                }`}
              >
                <span aria-hidden="true" className="h-3 w-3 flex-none rounded" style={{ background: s.color }} />
                {s.cat}
                <b className="ml-auto">{s.pct.toFixed(1)}%</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </ChartCard>
  );
}

export function CumulativeAreaChart({ series, metric, compare, animate, light }: ChartProps) {
  const c = chartColors(light);
  return (
    <ChartCard
      title={`Cumulative ${METRICS[metric].label.toLowerCase()} (demo)`}
      hint="Running total across the period. The gap between the filled area and the dashed line is the lead or lag versus the previous period."
      light={light}
      legend={
        <>
          <LegendItem color={c.cyan} faded label="Current cumulative" />
          {compare ? <LegendItem color={c.coral} dashed label="Previous cumulative" /> : null}
        </>
      }
    >
      <div role="img" aria-label="Cumulative area chart of demo data." className="h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={series} margin={{ top: 8, right: 14, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={c.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" {...axisProps(light)} />
            <YAxis width={44} tickFormatter={formatShort} {...axisProps(light)} />
            <Tooltip {...tooltipProps(metric, light)} />
            <Area
              type="monotone"
              dataKey="cumulative"
              name="Current cumulative (demo)"
              stroke={c.cyan}
              strokeWidth={3}
              fill={c.cyan}
              fillOpacity={0.3}
              isAnimationActive={animate}
            />
            {compare ? (
              <Line type="monotone" dataKey="previousCumulative" name="Previous cumulative (demo)" stroke={c.coral} strokeWidth={2.5} strokeDasharray="6 5" dot={false} isAnimationActive={animate} />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'mi', label: 'Month' },
  { key: 'cat', label: 'Category' },
  { key: 'enquiries', label: 'Enquiries', numeric: true },
  { key: 'conversions', label: 'Conversions', numeric: true },
  { key: 'revenue', label: 'Revenue (demo Rs)', numeric: true },
  { key: 'responseHrs', label: 'Response hrs', numeric: true },
  { key: 'satisfaction', label: 'Satisfaction %', numeric: true },
];

export function DrillTable({
  rows,
  sortKey,
  sortDir,
  onSort,
  light,
}: {
  rows: DemoRow[];
  sortKey: SortKey;
  sortDir: 1 | -1;
  onSort: (key: SortKey) => void;
  light: boolean;
}) {
  const line = light ? 'border-zinc-200' : 'border-[#26344a]';
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr>
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                scope="col"
                aria-sort={sortKey === col.key ? (sortDir === 1 ? 'ascending' : 'descending') : undefined}
                className={`border-b ${line} ${col.numeric ? 'text-right' : 'text-left'}`}
              >
                <button
                  type="button"
                  onClick={() => onSort(col.key)}
                  aria-label={`Sort by ${col.label}`}
                  className={`min-h-11 w-full px-2 py-2 text-[11px] font-extrabold uppercase tracking-wider ${mutedClass(light)} ${col.numeric ? 'text-right' : 'text-left'}`}
                >
                  {col.label}
                  {sortKey === col.key ? (sortDir === 1 ? ' ▲' : ' ▼') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.mi}-${r.cat}`} className={light ? 'hover:bg-zinc-50' : 'hover:bg-[#182231]'}>
              <td className={`whitespace-nowrap border-b px-2 py-3 ${line}`}>{r.monthFull}</td>
              <td className={`whitespace-nowrap border-b px-2 py-3 ${line}`}>
                <span aria-hidden="true" className="mr-2 inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: CAT_COLORS[r.cat] }} />
                {r.cat}
              </td>
              <td className={`whitespace-nowrap border-b px-2 py-3 text-right ${line}`}>{formatInt(r.enquiries)}</td>
              <td className={`whitespace-nowrap border-b px-2 py-3 text-right ${line}`}>{formatInt(r.conversions)}</td>
              <td className={`whitespace-nowrap border-b px-2 py-3 text-right ${line}`}>{formatInt(r.revenue)}</td>
              <td className={`whitespace-nowrap border-b px-2 py-3 text-right ${line}`}>{r.responseHrs.toFixed(1)}</td>
              <td className={`whitespace-nowrap border-b px-2 py-3 text-right ${line}`}>{r.satisfaction}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyTable({ onReset, light }: { onReset: () => void; light: boolean }) {
  return (
    <div className={`mt-4 rounded-2xl border border-dashed px-6 py-10 text-center ${light ? 'border-zinc-300' : 'border-zinc-700'}`}>
      <p aria-hidden="true" className={`text-4xl leading-none ${mutedClass(light)}`}>o</p>
      <h3 className="mt-3 text-xl font-bold">No rows match</h3>
      <p className={`mx-auto mt-2 max-w-md text-sm leading-relaxed ${mutedClass(light)}`}>
        The current category, search or drilldown combination has no demo data. Nothing is broken,
        the filter is just too narrow.
      </p>
      <div className="mt-4">
        <Button variant="primary" onClick={onReset}>
          Reset all filters
        </Button>
      </div>
    </div>
  );
}

export function SettingsRow({
  label,
  hint,
  checked,
  onChange,
  light,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  light: boolean;
}) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 border-b border-dashed py-3 last:border-b-0 ${light ? 'border-zinc-200' : 'border-[#26344a]'}`}>
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className={`mt-0.5 block text-[13px] leading-snug ${mutedClass(light)}`}>{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="h-6 w-6 flex-none accent-cyan-500"
      />
    </label>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-full bg-zinc-100 px-5 py-3 text-center text-sm font-semibold text-zinc-950 shadow-xl"
    >
      {message}
    </div>
  );
}
