/** Pure SOC logic: classification, extraction, queue filtering, KPIs,
 * chart buckets, timeline relations, report and CSV text. Unit tested. */
import {
  RULES, SEVERITIES, SEV_RANK, ruleById,
  type Incident, type QueueSort, type Rule, type Severity,
} from './data';

/** First matching rule wins, top to bottom. The info rule catches the rest. */
export function classify(raw: string): Rule {
  return RULES.find((r) => r.pattern.test(raw)) ?? RULES[RULES.length - 1]!;
}

export interface Extracted {
  ip: string | null; host: string | null; user: string | null; ts: number;
}
export function extractFields(raw: string, fallbackTs: number): Extracted {
  const ip = raw.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/)?.[0] ?? null;
  const host = raw.match(/host=([A-Za-z0-9._-]+)/)?.[1] ?? null;
  const user = raw.match(/user=([A-Za-z0-9._@-]+)/)?.[1] ?? null;
  let ts = fallbackTs;
  const iso = raw.match(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?Z?/);
  const hm = raw.match(/\b([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  if (iso) {
    const parsed = Date.parse(iso[0].replace(' ', 'T'));
    if (!Number.isNaN(parsed)) ts = parsed;
  } else if (hm) {
    const d = new Date(fallbackTs);
    d.setHours(Number(hm[1]), Number(hm[2]), 0, 0);
    ts = d.getTime();
  }
  return { ip, host, user, ts };
}

export function parseLine(
  raw: string, fallbackTs: number, seq: number, assignee: string, now: number = Date.now(),
): Incident {
  const rule = classify(raw);
  const { ip, host, user, ts } = extractFields(raw, fallbackTs);
  return {
    id: `INC-${seq}`, ts, raw, ip, host, user,
    ruleId: rule.id, title: rule.title, severity: rule.severity,
    tactic: rule.tactic, technique: rule.technique,
    status: 'Open', assignee,
    checks: rule.playbook.map(() => false), notes: '',
    history: [{
      ts: now,
      label: `Created and classified ${rule.severity} by rule: ${rule.title}`,
    }],
  };
}

export interface IngestResult {
  incidents: Incident[]; added: number; skipped: number; nextSeq: number;
}
/** Add lines, skipping exact duplicates already in the queue. */
export function ingestLines(
  existing: Incident[], lines: string[], seq: number, assignee: string,
  now: number = Date.now(),
): IngestResult {
  const seen = new Set(existing.map((i) => i.raw));
  const incidents = [...existing];
  let added = 0;
  let skipped = 0;
  let nextSeq = seq;
  lines.forEach((line, idx) => {
    const raw = line.trim();
    if (!raw) return;
    if (seen.has(raw)) { skipped++; return; }
    seen.add(raw);
    incidents.push(parseLine(raw, now - idx * 60000, nextSeq++, assignee, now));
    added++;
  });
  return { incidents, added, skipped, nextSeq };
}

export interface QueueFilters {
  query: string; severity: string; status: string; sort: QueueSort; showClosed: boolean;
}
export function filterIncidents(incidents: Incident[], f: QueueFilters): Incident[] {
  const q = f.query.trim().toLowerCase();
  const list = incidents.filter((i) => {
    if (!f.showClosed && i.status === 'Closed') return false;
    if (f.severity && i.severity !== f.severity) return false;
    if (f.status && i.status !== f.status) return false;
    if (q) {
      const hay = [i.id, i.title, i.severity, i.status, i.ip ?? '', i.host ?? '',
        i.user ?? '', i.tactic, i.technique, i.assignee, i.raw].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  list.sort((a, b) => {
    if (f.sort === 'newest') return b.ts - a.ts;
    if (f.sort === 'oldest') return a.ts - b.ts;
    if (f.sort === 'status') {
      return a.status.localeCompare(b.status) || SEV_RANK[b.severity] - SEV_RANK[a.severity];
    }
    return SEV_RANK[b.severity] - SEV_RANK[a.severity] || b.ts - a.ts;
  });
  return list;
}

export const playbookPct = (i: Incident): number =>
  (i.checks.length ? Math.round((i.checks.filter(Boolean).length / i.checks.length) * 100) : 100);

export interface Kpis {
  total: number; criticalOpen: number; open: number; closed: number; playbookAvg: number;
}
export function computeKpis(incidents: Incident[]): Kpis {
  const open = incidents.filter((i) => i.status !== 'Closed');
  return {
    total: incidents.length,
    criticalOpen: incidents.filter((i) => i.severity === 'Critical' && i.status !== 'Closed').length,
    open: open.length,
    closed: incidents.filter((i) => i.status === 'Closed').length,
    playbookAvg: open.length
      ? Math.round(open.reduce((sum, i) => sum + playbookPct(i), 0) / open.length)
      : 0,
  };
}

export interface SeveritySlice { name: Severity; value: number }
export function severityCounts(incidents: Incident[]): SeveritySlice[] {
  return SEVERITIES.map((name) => ({
    name, value: incidents.filter((i) => i.severity === name).length,
  }));
}

export interface HourBucket { label: string; count: number; critical: number }
/** Incidents per hour for the last 12 hours, oldest first. */
export function hourlyBuckets(incidents: Incident[], now: number = Date.now()): HourBucket[] {
  const buckets: HourBucket[] = [];
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  for (let back = 11; back >= 0; back--) {
    const from = start.getTime() - back * 3600000;
    const to = from + 3600000;
    const inHour = incidents.filter((i) => i.ts >= from && i.ts < to);
    const d = new Date(from);
    buckets.push({
      label: `${String(d.getHours()).padStart(2, '0')}:00`,
      count: inHour.length,
      critical: inHour.filter((i) => i.severity === 'Critical').length,
    });
  }
  return buckets;
}

/** Other incidents sharing IP, host or user, newest first. */
export function relatedIncidents(incidents: Incident[], target: Incident): Incident[] {
  return incidents
    .filter((i) => i.id !== target.id && (
      (target.ip && i.ip === target.ip)
      || (target.host && i.host === target.host)
      || (target.user && i.user === target.user)))
    .sort((a, b) => b.ts - a.ts);
}

export interface TimelineEntry { ts: number; label: string; kind: 'event' | 'related' | 'history' }
export function timelineFor(incidents: Incident[], target: Incident): TimelineEntry[] {
  const entries: TimelineEntry[] = [
    { ts: target.ts, label: `Log event observed: ${target.title}`, kind: 'event' },
    ...relatedIncidents(incidents, target).map((o): TimelineEntry => ({
      ts: o.ts,
      label: `Related: ${o.title} (${o.id}, ${o.severity})`,
      kind: 'related',
    })),
    ...target.history.map((h): TimelineEntry => ({ ts: h.ts, label: h.label, kind: 'history' })),
  ];
  return entries.sort((a, b) => a.ts - b.ts);
}

const pad = (n: number): string => String(n).padStart(2, '0');
export function fmtTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function reportText(i: Incident, now: number = Date.now()): string {
  const rule = ruleById(i.ruleId);
  const lines = [
    'SOC INCIDENT REPORT (SYNTHETIC DEMO DATA)',
    `Generated: ${fmtTime(now)} local, from the SOC Triage Console portfolio demo`,
    '', `Incident: ${i.id}`, `Title: ${i.title}`,
    `Severity: ${i.severity} (rule-based, rule: ${rule.title})`,
    `Status: ${i.status}`, `Assignee: ${i.assignee}`,
    `Event time: ${fmtTime(i.ts)} local`,
    `Source IP: ${i.ip ?? 'not present in log line'}`,
    `Host: ${i.host ?? 'not present'}`, `User: ${i.user ?? 'not present'}`,
    '', 'MITRE ATT&CK', `Tactic: ${i.tactic}`, `Technique: ${i.technique}`,
    '', `Why this severity: ${rule.why}`, '', 'Raw log line:', i.raw,
    '', `Playbook progress: ${playbookPct(i)}%`,
    ...rule.playbook.map((step, idx) => `${i.checks[idx] ? '[x]' : '[ ]'} ${step}`),
    '', 'Analyst notes:', i.notes || '(none)', '', 'History:',
    ...i.history.map((h) => `- ${fmtTime(h.ts)} ${h.label}`),
    '',
    'Note: this report was produced from synthetic demo data in a static browser page. It is not a real security incident.',
  ];
  return lines.join('\n');
}

const csvCell = (v: string | number): string => `"${String(v).replace(/"/g, '""')}"`;
export function queueCsv(incidents: Incident[]): string {
  const rows: (string | number)[][] = [[
    'id', 'event_time', 'severity', 'status', 'title', 'source_ip', 'host',
    'user', 'mitre_tactic', 'mitre_technique', 'assignee', 'playbook_pct', 'data_note',
  ]];
  [...incidents].sort((a, b) => a.ts - b.ts).forEach((i) => {
    rows.push([i.id, fmtTime(i.ts), i.severity, i.status, i.title, i.ip ?? '',
      i.host ?? '', i.user ?? '', i.tactic, i.technique, i.assignee,
      playbookPct(i), 'synthetic demo data']);
  });
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}
