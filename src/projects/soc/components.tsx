'use client';
import { motion } from 'framer-motion';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Badge } from '@/components/shared/ui';
import {
  RULES, SEV_COLOR, type Incident, type IncidentStatus, type Severity,
} from './data';
import { fmtTime, playbookPct, type HourBucket, type SeveritySlice } from './logic';

export function SeverityBadge({ severity }: { severity: Severity }) {
  const tone = severity === 'Critical' ? 'red'
    : severity === 'High' ? 'amber'
      : severity === 'Medium' ? 'violet' : 'green';
  return <Badge tone={tone}>{severity}</Badge>;
}

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const tone = status === 'Closed' ? 'green' : status === 'Investigating' ? 'blue' : 'zinc';
  return <Badge tone={tone}>{status}</Badge>;
}

const tooltipStyle = {
  background: '#151522', border: '1px solid #3f3f56', borderRadius: 12,
  color: '#f4f4f5', fontSize: 13,
};

export function SeverityDonut({ data, total }: { data: SeveritySlice[]; total: number }) {
  const slices = data.filter((d) => d.value > 0);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative h-[168px] w-[168px] shrink-0" role="img"
          aria-label={`Severity donut chart: ${data.map((d) => `${d.name} ${d.value}`).join(', ')}`}>
          {total > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52}
                  outerRadius={78} paddingAngle={2} stroke="#12121c" strokeWidth={2}>
                  {slices.map((d) => <Cell key={d.name} fill={SEV_COLOR[d.name]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-full border border-dashed border-zinc-700 text-sm text-zinc-500">
              No incidents
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-extrabold">{total}</span>
            <span className="text-xs text-zinc-400">incidents</span>
          </div>
        </div>
        <ul className="flex flex-col gap-1.5 text-sm" aria-label="Severity legend">
          {data.map((d) => (
            <li key={d.name} className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: SEV_COLOR[d.name] }} />
              <span className="w-20 text-zinc-300">{d.name}</span>
              <strong>{d.value}</strong>
              <span className="text-zinc-500">
                {total ? `${Math.round((d.value / total) * 100)}%` : '0%'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function HourlyBars({ data }: { data: HourBucket[] }) {
  return (
    <div>
      <div className="h-[180px] w-full" role="img"
        aria-label={`Hourly incident bars, last 12 hours: ${data.map((b) => `${b.label} ${b.count}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid stroke="#26263a" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }}
              axisLine={{ stroke: '#3f3f56' }} tickLine={false} interval={1} />
            <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 11 }}
              axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#ffffff14' }}
              formatter={(value, name) => [value, name === 'count' ? 'Incidents' : 'Critical']} />
            <Bar dataKey="count" radius={[5, 5, 0, 0]} minPointSize={2}>
              {data.map((b) => (
                <Cell key={b.label} fill={b.critical > 0 ? '#ff4d4d' : '#38bdf8'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-xs text-zinc-400">
        Red bars contain at least one Critical incident in that hour.
      </p>
    </div>
  );
}

export function RuleList() {
  return (
    <div className="flex flex-col gap-2">
      {RULES.map((r, idx) => (
        <details key={r.id} className="rounded-xl bg-zinc-900/70 px-3.5 py-2 ring-1 ring-zinc-800">
          <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 text-sm font-medium">
            <span className="text-zinc-500">{idx + 1}.</span>
            <SeverityBadge severity={r.severity} />
            <span>{r.title}</span>
          </summary>
          <div className="pb-2 pl-1 text-sm leading-relaxed text-zinc-400">
            <p>Pattern: <code className="break-all text-xs text-zinc-200">{String(r.pattern)}</code></p>
            <p className="mt-1">
              MITRE ATT&amp;CK: <span className="text-zinc-200">{r.tactic}</span>
              {' / '}<span className="text-zinc-200">{r.technique}</span>
            </p>
            <p className="mt-1">{r.why}</p>
          </div>
        </details>
      ))}
    </div>
  );
}

interface IncidentRowProps {
  incident: Incident; selected: boolean; compact: boolean;
  onSelect: (id: string) => void;
}

export function IncidentRow({ incident: i, selected, compact, onSelect }: IncidentRowProps) {
  const pct = playbookPct(i);
  return (
    <motion.button
      type="button" layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      onClick={() => onSelect(i.id)} aria-pressed={selected}
      aria-label={`Select ${i.id}, ${i.title}, ${i.severity}, ${i.status}`}
      className={`w-full rounded-xl text-left ring-1 transition ${compact ? 'p-2.5' : 'p-3.5'} ${
        selected ? 'bg-[#1d1d30] ring-amber-400' : 'bg-[#171724] ring-[#2c2c42] hover:ring-zinc-500'
      } ${i.status === 'Closed' ? 'opacity-60' : ''}`}
      style={{ borderLeft: `4px solid ${SEV_COLOR[i.severity]}` }}
    >
      <span className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={i.severity} />
        <span className="min-w-0 flex-1 font-semibold leading-snug">{i.title}</span>
        <StatusBadge status={i.status} />
      </span>
      <span className="mt-1.5 block text-xs text-zinc-400">
        {i.id} · {fmtTime(i.ts)} · {i.host ?? 'host not in line'}
        {i.user ? ` · ${i.user}` : ''}{i.ip ? ` · ${i.ip}` : ''}
      </span>
      <span className="mt-1 block text-xs text-zinc-500">
        MITRE: {i.tactic} / {i.technique} · {i.assignee} · playbook {pct}%
      </span>
    </motion.button>
  );
}
