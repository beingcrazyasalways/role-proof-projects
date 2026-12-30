import { describe, expect, it } from 'vitest';
import { RULES, SAMPLE_SCENARIOS, sampleLines } from './data';
import {
  classify, computeKpis, extractFields, filterIncidents, hourlyBuckets,
  ingestLines, parseLine, playbookPct, queueCsv, relatedIncidents,
  reportText, severityCounts, timelineFor,
} from './logic';

const NOW = Date.parse('2026-12-30T12:00:00Z');
const sample = () => ingestLines([], sampleLines(new Date(NOW)), 1, 'Unassigned', NOW);

describe('rules', () => {
  it('has 14 rules, each with MITRE mapping, reason and playbook', () => {
    expect(RULES).toHaveLength(14);
    for (const r of RULES) {
      expect(r.tactic.length).toBeGreaterThan(0);
      expect(r.technique.length).toBeGreaterThan(0);
      expect(r.why.length).toBeGreaterThan(10);
      expect(r.playbook.length).toBeGreaterThanOrEqual(3);
    }
  });
  it('uses no em dash in rules or sample data', () => {
    expect(JSON.stringify(RULES.map((r) => ({ ...r, pattern: String(r.pattern) }))))
      .not.toContain('\u2014');
    expect(JSON.stringify(SAMPLE_SCENARIOS)).not.toContain('\u2014');
  });
  it('classifies first match wins, with info as the honest fallback', () => {
    expect(classify('ransomware: shadow copies deleted').severity).toBe('Critical');
    expect(classify('brute force: 48 failed password attempts').id).toBe('bruteforce');
    expect(classify('failed login for user=rahul.verma').id).toBe('failed-login');
    expect(classify('nightly job completed successfully').id).toBe('info');
    expect(classify('nightly job completed successfully').severity).toBe('Low');
  });
});

describe('seeded synthetic sample', () => {
  it('loads exactly 28 incidents with documentation IPs only', () => {
    const { incidents, added, skipped } = sample();
    expect(SAMPLE_SCENARIOS).toHaveLength(28);
    expect(added).toBe(28);
    expect(skipped).toBe(0);
    expect(incidents).toHaveLength(28);
    const ips = incidents.map((i) => i.ip).filter(Boolean) as string[];
    for (const ip of ips) {
      expect(/^(192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|10\.)/.test(ip)).toBe(true);
    }
  });
  it('counts severities from the rules', () => {
    const counts = Object.fromEntries(severityCounts(sample().incidents).map((s) => [s.name, s.value]));
    expect(counts.Critical).toBe(5);
    expect(counts.Low).toBe(3);
    expect((counts.Critical ?? 0) + (counts.High ?? 0) + (counts.Medium ?? 0) + (counts.Low ?? 0)).toBe(28);
  });
  it('skips exact duplicate lines on re-ingest', () => {
    const first = sample();
    const second = ingestLines(first.incidents, sampleLines(new Date(NOW)), first.nextSeq, 'Unassigned', NOW);
    expect(second.added).toBe(0);
    expect(second.skipped).toBe(28);
  });
});

describe('extraction and queue', () => {
  it('extracts IP, host, user and timestamp', () => {
    const f = extractFields(
      '2026-12-30T21:14:02Z auth host=vpn-gw-01 user=admin failed password from 203.0.113.44', NOW);
    expect(f).toMatchObject({ ip: '203.0.113.44', host: 'vpn-gw-01', user: 'admin' });
    expect(f.ts).toBe(Date.parse('2026-12-30T21:14:02Z'));
  });
  it('searches, filters and sorts the queue', () => {
    const { incidents } = sample();
    const base = { query: '', severity: '', status: '', sort: 'severity' as const, showClosed: true };
    expect(filterIncidents(incidents, base)[0]?.severity).toBe('Critical');
    expect(filterIncidents(incidents, { ...base, severity: 'Critical' })).toHaveLength(5);
    expect(filterIncidents(incidents, { ...base, query: 'WS-114' }).length).toBeGreaterThanOrEqual(2);
    expect(filterIncidents(incidents, { ...base, query: 'T1486' })).toHaveLength(1);
    const closed = incidents.map((i, idx) => (idx === 0 ? { ...i, status: 'Closed' as const } : i));
    expect(filterIncidents(closed, { ...base, showClosed: false })).toHaveLength(27);
  });
  it('computes KPIs, playbook progress and hourly buckets', () => {
    const { incidents } = sample();
    const k = computeKpis(incidents);
    expect(k).toMatchObject({ total: 28, criticalOpen: 5, open: 28, closed: 0, playbookAvg: 0 });
    const first = incidents[0]!;
    expect(playbookPct({ ...first, checks: first.checks.map(() => true) })).toBe(100);
    const buckets = hourlyBuckets(incidents, NOW);
    expect(buckets).toHaveLength(12);
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBeGreaterThan(20);
  });
  it('finds related incidents and builds a timeline', () => {
    const { incidents } = sample();
    const c2 = incidents.find((i) => i.ruleId === 'c2')!;
    expect(relatedIncidents(incidents, c2).length).toBeGreaterThanOrEqual(1);
    const tl = timelineFor(incidents, c2);
    expect(tl.some((e) => e.kind === 'event' && e.label.includes('Log event observed'))).toBe(true);
    expect([...tl].sort((a, b) => a.ts - b.ts)).toEqual(tl);
    expect(tl.some((e) => e.kind === 'related')).toBe(true);
    expect(tl.some((e) => e.kind === 'history')).toBe(true);
  });
});

describe('exports', () => {
  it('writes a labelled per-incident report', () => {
    const inc = parseLine('edr host=WS-114 user=priya.sharma ransomware shadow copies deleted',
      NOW, 1, 'Suryansh (L1)', NOW);
    const text = reportText(inc, NOW);
    expect(text).toContain('SYNTHETIC DEMO DATA');
    expect(text).toContain('T1486 Data Encrypted for Impact');
    expect(text).toContain('Why this severity:');
    expect(text).not.toContain('\u2014');
  });
  it('writes queue CSV with a synthetic data note on every row', () => {
    const csv = queueCsv(sample().incidents);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(29);
    expect(lines[0]).toContain('data_note');
    expect(lines.slice(1).every((l) => l.includes('synthetic demo data'))).toBe(true);
  });
});
