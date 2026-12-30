'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Badge, Button, Card, DemoBadge, EmptyState, Field, Modal,
  PageShell, ProjectHeader, StatCard, inputCls,
} from '@/components/shared/ui';
import { copyText, download } from '@/lib/hooks';
import {
  ANALYSTS, DEFAULT_SETTINGS, SEVERITIES, SHORTCUTS, STORE_KEY, ruleById, sampleLines,
  type Incident, type IncidentStatus, type QueueSort, type SocState,
} from './data';
import {
  computeKpis, filterIncidents, fmtTime, hourlyBuckets, ingestLines,
  playbookPct, queueCsv, relatedIncidents, reportText, severityCounts, timelineFor,
} from './logic';
import { HourlyBars, IncidentRow, RuleList, SeverityBadge, SeverityDonut, StatusBadge } from './components';

function seedState(assignee: string = DEFAULT_SETTINGS.assignee): SocState {
  const result = ingestLines([], sampleLines(), 1, assignee);
  const visible = filterIncidents(result.incidents, {
    query: '', severity: '', status: '', sort: 'severity', showClosed: true,
  });
  return {
    incidents: result.incidents,
    selectedId: visible[0]?.id ?? null,
    settings: { ...DEFAULT_SETTINGS, assignee },
    seq: result.nextSeq,
  };
}

export default function SocApp() {
  const [state, setState] = useState<SocState>(() => seedState());
  const [logText, setLogText] = useState('');
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState<QueueSort>('severity');
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [toast, setToast] = useState('');
  const [clock, setClock] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLTextAreaElement>(null);
  const hydrated = useRef(false);

  /* Restore the saved demo queue once, then persist on every change while
   * the persist setting is on. Off means nothing is stored after leaving. */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SocState;
        if (parsed && Array.isArray(parsed.incidents)) {
          setState({
            incidents: parsed.incidents,
            selectedId: parsed.selectedId ?? null,
            settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
            seq: parsed.seq ?? parsed.incidents.length + 1,
          });
        }
      }
    } catch { /* blocked storage, seeded sample stays */ }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      if (state.settings.persist) {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } else {
        window.localStorage.removeItem(STORE_KEY);
      }
    } catch { /* storage blocked, demo keeps working in memory */ }
  }, [state]);

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-IN',
      { hour: '2-digit', minute: '2-digit' }));
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  const visible = useMemo(() => filterIncidents(state.incidents, {
    query, severity, status, sort, showClosed: state.settings.showClosed,
  }), [state.incidents, state.settings.showClosed, query, severity, status, sort]);
  const selected = state.incidents.find((i) => i.id === state.selectedId) ?? null;
  const kpis = computeKpis(state.incidents);
  const visibleRef = useRef<Incident[]>([]);
  visibleRef.current = visible;
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = state.selectedId;

  const updateIncident = (id: string, patch: Partial<Incident>, historyLabel?: string) => {
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((i) => (i.id === id
        ? {
          ...i, ...patch,
          history: historyLabel
            ? [...i.history, { ts: Date.now(), label: historyLabel }]
            : i.history,
        }
        : i)),
    }));
  };

  const setIncidentStatus = (id: string, next: IncidentStatus) => {
    updateIncident(id, { status: next }, `Status changed to ${next}`);
    setToast(`${id} is now ${next}.`);
  };
  const setAssignee = (id: string, who: string) => {
    updateIncident(id, { assignee: who }, `Assigned to ${who}`);
    setToast(`${id} assigned to ${who}.`);
  };

  const ingest = (lines: string[], sourceLabel: string) => {
    const result = ingestLines(state.incidents, lines, state.seq, state.settings.assignee);
    setState((prev) => ({
      ...prev, incidents: result.incidents, seq: result.nextSeq,
    }));
    setToast(`${result.added} incident${result.added === 1 ? '' : 's'} added from ${sourceLabel}`
      + (result.skipped
        ? `, ${result.skipped} duplicate line${result.skipped === 1 ? '' : 's'} skipped`
        : '') + '.');
    return result;
  };

  const loadSample = () => {
    setState((prev) => ({ ...seedState(prev.settings.assignee), settings: prev.settings }));
    setToast('Seeded synthetic sample loaded: 28 incidents, identical on every load.');
  };

  const exportCsv = () => {
    if (!state.incidents.length) {
      setToast('Queue is empty. Load the synthetic sample first.');
      return;
    }
    download('soc-queue-demo.csv', queueCsv(state.incidents), 'text/csv');
    setToast(`Queue CSV downloaded (${state.incidents.length} incidents, labelled synthetic).`);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
        || el.tagName === 'SELECT' || el.isContentEditable));
      if (e.key === 'Escape') {
        setShowHelp(false);
        if (typing) el?.blur();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const list = visibleRef.current;
      const idx = list.findIndex((i) => i.id === selectedRef.current);
      const current = idx >= 0 ? list[idx] : undefined;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === 'n') { e.preventDefault(); logRef.current?.focus(); }
      else if (e.key === '?') setShowHelp((v) => !v);
      else if (e.key === 'j' || e.key === 'k') {
        if (!list.length) return;
        const next = idx === -1 ? 0
          : e.key === 'j' ? Math.min(list.length - 1, idx + 1) : Math.max(0, idx - 1);
        setState((prev) => ({ ...prev, selectedId: list[next]?.id ?? null }));
      } else if (current && e.key === 'i') setIncidentStatus(current.id, 'Investigating');
      else if (current && e.key === 'c') setIncidentStatus(current.id, 'Closed');
      else if (current && e.key === 'r') setIncidentStatus(current.id, 'Open');
      else if (current && e.key === 'a') {
        const nextAnalyst = ANALYSTS[(ANALYSTS.indexOf(current.assignee) + 1) % ANALYSTS.length]!;
        setAssignee(current.id, nextAnalyst);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // Handlers use refs and functional updates, so one binding is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearFilters = () => { setQuery(''); setSeverity(''); setStatus(''); };
  const rule = selected ? ruleById(selected.ruleId) : null;
  const related = selected ? relatedIncidents(state.incidents, selected) : [];
  const timeline = selected ? timelineFor(state.incidents, selected) : [];

  return (
    <div className="min-h-screen bg-[#09090f] text-zinc-100">
      <PageShell wide>
        <ProjectHeader
          kicker="SOC demo"
          title="SOC Triage Console"
          blurb="Paste log lines or load the synthetic sample set. Visible rules classify severity, map each hit to MITRE ATT&CK, and put it in a queue you can search, assign, work through a playbook, and export as a report. By Suryansh Thakur, portfolio demo."
          badge="SYNTHETIC DEMO DATA"
        />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <DemoBadge label="Synthetic demo data" />
          {clock ? (
            <span className="text-sm text-zinc-400" aria-label="Local time">{clock} local</span>
          ) : null}
          <span className="ml-auto flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setShowHelp(true)} aria-haspopup="dialog">
              Shortcuts <kbd>?</kbd>
            </Button>
            <Button variant="ghost" aria-expanded={showSettings}
              onClick={() => setShowSettings((v) => !v)}>
              Settings
            </Button>
            <Button onClick={exportCsv}>Export queue CSV</Button>
          </span>
        </div>

        <Card className="mb-4 !p-4">
          <p className="text-sm leading-relaxed text-zinc-300">
            <strong>Honest scope.</strong> This is a static browser demo. There is no live SIEM,
            no server and no real company data. Sample logs are synthetic, use documentation IP
            ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) plus private addresses, and
            every classification rule is shown on this page so each severity decision can be
            explained in an interview. A production version would ingest from a real SIEM or log
            pipeline, authenticate analysts, and store incidents in a database.
          </p>
        </Card>

        <section aria-label="Live counts" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Total incidents" value={kpis.total} />
          <StatCard label="Critical, still open" value={kpis.criticalOpen}
            sub={kpis.criticalOpen ? 'Work these first' : 'None open'} />
          <StatCard label="Open or investigating" value={kpis.open} />
          <StatCard label="Closed" value={kpis.closed} />
          <StatCard label="Playbook progress, open" value={`${kpis.playbookAvg}%`} />
        </section>

        <AnimatePresence>
          {showSettings ? (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}>
              <Card className="mt-4">
                <h2 className="font-bold">Settings</h2>
                <p className="mb-3 text-sm text-zinc-400">
                  Saved in this browser only, with the demo queue, so a refresh loses nothing.
                </p>
                <div className="flex flex-col gap-3">
                  <Field label="Default assignee for new incidents">
                    <select value={state.settings.assignee} className={inputCls}
                      onChange={(e) => {
                        const who = e.target.value;
                        setState((p) => ({ ...p, settings: { ...p.settings, assignee: who } }));
                        setToast(`New incidents will be assigned to ${who}.`);
                      }}>
                      {ANALYSTS.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </Field>
                  <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                    <span>Show closed incidents in queue
                      <small className="block text-zinc-400">Turn off to focus only on work still open.</small>
                    </span>
                    <input type="checkbox" className="h-6 w-6 accent-amber-400"
                      checked={state.settings.showClosed}
                      onChange={(e) => setState((p) => ({
                        ...p, settings: { ...p.settings, showClosed: e.target.checked },
                      }))} />
                  </label>
                  <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                    <span>Compact density
                      <small className="block text-zinc-400">Tighter queue rows for smaller screens.</small>
                    </span>
                    <input type="checkbox" className="h-6 w-6 accent-amber-400"
                      checked={state.settings.compact}
                      onChange={(e) => setState((p) => ({
                        ...p, settings: { ...p.settings, compact: e.target.checked },
                      }))} />
                  </label>
                  <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                    <span>Save queue in this browser
                      <small className="block text-zinc-400">Off means nothing is stored after you leave.</small>
                    </span>
                    <input type="checkbox" className="h-6 w-6 accent-amber-400"
                      checked={state.settings.persist}
                      onChange={(e) => {
                        const on = e.target.checked;
                        setState((p) => ({ ...p, settings: { ...p.settings, persist: on } }));
                        setToast(on
                          ? 'Saving on. The demo queue will survive a refresh.'
                          : 'Saving off. Stored demo state removed from this browser.');
                      }} />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => {
                      loadSample();
                      setToast('Reset to the seeded synthetic sample set.');
                    }}>
                      Reset to synthetic sample
                    </Button>
                    <Button variant="danger" onClick={() => {
                      try { window.localStorage.removeItem(STORE_KEY); } catch { /* blocked */ }
                      setToast('Saved demo state cleared from this browser.');
                    }}>
                      Clear saved demo state
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="mt-4 grid items-start gap-4 xl:grid-cols-[380px_minmax(0,1fr)_420px] lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Card>
              <h2 className="font-bold">1. Ingest logs</h2>
              <p className="mb-3 mt-1 text-sm text-zinc-400">
                One log line per incident. Timestamps, source IPs, hosts and users are
                extracted when present.
              </p>
              <Field label="Paste log lines">
                <textarea ref={logRef} value={logText} rows={7} spellCheck={false}
                  className={`${inputCls} font-mono text-xs leading-relaxed`}
                  placeholder="2026-12-30T21:14:02Z auth sshd: Failed password for user=admin from 203.0.113.44 host=vpn-gw-01"
                  onChange={(e) => setLogText(e.target.value)} />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => {
                  if (!logText.trim()) {
                    setToast('Paste at least one log line first, or load the synthetic sample.');
                    logRef.current?.focus();
                    return;
                  }
                  ingest(logText.split(/\r?\n/), 'pasted logs');
                  setLogText('');
                }}>
                  Parse and classify
                </Button>
                <Button variant="ghost" onClick={loadSample}>Load synthetic sample</Button>
                <Button variant="ghost" onClick={() => {
                  const ex = `${new Date().toISOString().replace(/\.\d+Z$/, 'Z')} auth host=vpn-gw-01 user=admin failed password from 203.0.113.44`;
                  setLogText((prev) => (prev ? `${prev.replace(/\n?$/, '\n')}${ex}` : ex));
                  logRef.current?.focus();
                }}>
                  Insert one example line
                </Button>
                <Button variant="danger" onClick={() => {
                  if (!state.incidents.length) {
                    setToast('Queue is already empty.');
                    return;
                  }
                  if (!window.confirm(`Clear all ${state.incidents.length} demo incidents from the queue?`)) return;
                  setState((p) => ({ ...p, incidents: [], selectedId: null }));
                  setToast('Queue cleared. Load the synthetic sample to start again.');
                }}>
                  Clear queue
                </Button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                Press <kbd>n</kbd> to jump here, <kbd>/</kbd> to search the queue,
                <kbd> j</kbd> and <kbd>k</kbd> to move through incidents. The sample set is
                seeded, so it is identical on every load.
              </p>
            </Card>

            <Card>
              <h2 className="font-bold">Severity mix</h2>
              <p className="mb-3 mt-1 text-sm text-zinc-400">
                Live from the current queue, closed incidents included.
              </p>
              <SeverityDonut data={severityCounts(state.incidents)} total={state.incidents.length} />
              <h3 className="mb-2 mt-5 font-bold">Incidents by hour, last 12 hours</h3>
              <HourlyBars data={hourlyBuckets(state.incidents)} />
            </Card>

            <Card>
              <h2 className="font-bold">Classification rules</h2>
              <p className="mb-3 mt-1 text-sm text-zinc-400">
                14 rules, first matching rule wins, top to bottom. Nothing is hidden in a model.
                Each rule shows its pattern, MITRE ATT&amp;CK mapping and plain-words reason.
              </p>
              <RuleList />
            </Card>
          </div>

          <Card>
            <h2 className="font-bold">2. Incident queue</h2>
            <p className="mb-3 mt-1 text-sm text-zinc-400">
              Search, filter and sort. Select an incident to work it in the detail panel.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input ref={searchRef} type="search" value={query} className={`${inputCls} sm:col-span-2`}
                placeholder="Search title, IP, host, user, MITRE..."
                aria-label="Search incidents"
                onChange={(e) => setQuery(e.target.value)} />
              <select value={severity} className={inputCls} aria-label="Filter by severity"
                onChange={(e) => setSeverity(e.target.value)}>
                <option value="">All severities</option>
                {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={status} className={inputCls} aria-label="Filter by status"
                onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                <option>Open</option>
                <option>Investigating</option>
                <option>Closed</option>
              </select>
              <select value={sort} className={`${inputCls} sm:col-span-2`} aria-label="Sort queue"
                onChange={(e) => setSort(e.target.value as QueueSort)}>
                <option value="severity">Sort: severity first</option>
                <option value="newest">Sort: newest first</option>
                <option value="oldest">Sort: oldest first</option>
                <option value="status">Sort: status</option>
              </select>
            </div>
            <p className="my-3 text-sm text-zinc-400" role="status" aria-live="polite">
              Showing {visible.length} of {state.incidents.length} incidents
              {!state.settings.showClosed ? ' (closed hidden by Settings)' : ''}
            </p>
            {state.incidents.length === 0 ? (
              <EmptyState title="No incidents in the queue"
                hint="Paste log lines, or load the seeded synthetic sample of 28 incidents."
                action={<Button variant="primary" onClick={loadSample}>Load synthetic sample</Button>} />
            ) : visible.length === 0 ? (
              <EmptyState title="No incidents match these filters"
                hint="Try a different search term, or clear the severity and status filters."
                action={<Button variant="primary" onClick={clearFilters}>Clear search and filters</Button>} />
            ) : (
              <div className="flex max-h-[900px] flex-col gap-2 overflow-y-auto pr-1">
                {visible.map((i) => (
                  <IncidentRow key={i.id} incident={i}
                    selected={i.id === state.selectedId}
                    compact={state.settings.compact}
                    onSelect={(id) => setState((p) => ({ ...p, selectedId: id }))} />
                ))}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-2 xl:col-span-1">
            {!selected || !rule ? (
              <EmptyState title="No incident selected"
                hint="Pick an incident from the queue to see its raw log, MITRE mapping, timeline and playbook." />
            ) : (
              <div className="flex flex-col gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="min-w-0 flex-1 text-xl font-extrabold leading-snug">{selected.title}</h2>
                    <SeverityBadge severity={selected.severity} />
                    <StatusBadge status={selected.status} />
                  </div>
                  <dl className="mt-3 grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                    <dt className="text-zinc-400">Incident</dt>
                    <dd className="font-mono">{selected.id}</dd>
                    <dt className="text-zinc-400">Event time</dt>
                    <dd>{fmtTime(selected.ts)} local</dd>
                    <dt className="text-zinc-400">Source IP</dt>
                    <dd className="break-all font-mono">{selected.ip ?? 'Not present in log line'}</dd>
                    <dt className="text-zinc-400">Host</dt>
                    <dd className="break-all font-mono">{selected.host ?? 'Not present'}</dd>
                    <dt className="text-zinc-400">User</dt>
                    <dd className="break-all font-mono">{selected.user ?? 'Not present'}</dd>
                    <dt className="text-zinc-400">Rule matched</dt>
                    <dd>{rule.title}</dd>
                  </dl>
                </div>

                <div className="rounded-xl bg-violet-950/60 p-3.5 ring-1 ring-violet-800">
                  <p className="font-bold">MITRE ATT&amp;CK</p>
                  <p className="mt-1 text-sm">Tactic: {selected.tactic}</p>
                  <p className="text-sm">Technique: {selected.technique}</p>
                </div>
                <p className="text-sm leading-relaxed text-zinc-300">
                  <strong className="text-zinc-100">Why this severity:</strong> {rule.why}
                </p>

                <section aria-label="Raw log line">
                  <h3 className="mb-2 font-bold">Raw log line</h3>
                  <pre className="whitespace-pre-wrap break-all rounded-xl bg-black/60 p-3.5 font-mono text-xs leading-relaxed text-emerald-200 ring-1 ring-zinc-800">
                    {selected.raw}
                  </pre>
                </section>

                <section aria-label="Assign and status">
                  <h3 className="mb-2 font-bold">Assign and status</h3>
                  <Field label="Assignee">
                    <select value={selected.assignee} className={inputCls}
                      onChange={(e) => setAssignee(selected.id, e.target.value)}>
                      {ANALYSTS.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </Field>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selected.status === 'Open' ? (
                      <Button variant="ghost"
                        onClick={() => setIncidentStatus(selected.id, 'Investigating')}>
                        Mark investigating
                      </Button>
                    ) : null}
                    {selected.status !== 'Closed' ? (
                      <Button variant="primary"
                        onClick={() => setIncidentStatus(selected.id, 'Closed')}>
                        Close incident
                      </Button>
                    ) : (
                      <Button variant="primary"
                        onClick={() => setIncidentStatus(selected.id, 'Open')}>
                        Reopen incident
                      </Button>
                    )}
                  </div>
                </section>

                <section aria-label="Playbook checklist">
                  <h3 className="font-bold">
                    Playbook checklist, {playbookPct(selected)}% done
                  </h3>
                  <div className="my-2.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
                    role="progressbar" aria-label="Playbook progress"
                    aria-valuenow={playbookPct(selected)} aria-valuemin={0} aria-valuemax={100}>
                    <motion.div className="h-full rounded-full bg-amber-400"
                      animate={{ width: `${playbookPct(selected)}%` }} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {rule.playbook.map((step, idx) => (
                      <label key={step}
                        className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm ring-1 ring-zinc-800 ${
                          selected.checks[idx] ? 'bg-emerald-950/50 text-zinc-400' : 'bg-zinc-900/60'}`}>
                        <input type="checkbox" className="h-6 w-6 shrink-0 accent-emerald-400"
                          checked={Boolean(selected.checks[idx])}
                          aria-label={`Playbook step ${idx + 1}: ${step}`}
                          onChange={(e) => {
                            const checks = selected.checks.map(
                              (c, j) => (j === idx ? e.target.checked : c));
                            updateIncident(selected.id, { checks });
                          }} />
                        <span className={selected.checks[idx] ? 'line-through' : ''}>{step}</span>
                      </label>
                    ))}
                  </div>
                </section>

                <Field label="Analyst notes (saved with the demo queue)">
                  <textarea value={selected.notes} rows={3} className={inputCls}
                    placeholder="What did you check? What did you decide?"
                    onChange={(e) => updateIncident(selected.id, { notes: e.target.value })} />
                </Field>

                <section aria-label="Timeline">
                  <h3 className="mb-2 font-bold">Timeline</h3>
                  {related.length ? (
                    <p className="mb-2 text-sm text-zinc-400">
                      {related.length} related incident{related.length === 1 ? '' : 's'} sharing
                      IP, host or user. Tap one in the queue list to open it.
                    </p>
                  ) : (
                    <p className="mb-2 text-sm text-zinc-400">
                      No related incidents share this IP, host or user.
                    </p>
                  )}
                  <ol className="flex flex-col gap-2 border-l-2 border-zinc-800 pl-4">
                    {timeline.map((entry, idx) => (
                      <li key={`${entry.ts}-${idx}`} className="relative text-sm">
                        <span aria-hidden="true"
                          className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${
                            entry.kind === 'event' ? 'bg-red-400'
                              : entry.kind === 'related' ? 'bg-amber-400' : 'bg-sky-400'}`} />
                        <time className="block text-xs text-zinc-500">{fmtTime(entry.ts)}</time>
                        <span className={entry.kind === 'related' ? 'text-amber-200' : ''}>
                          {entry.label}
                        </span>
                      </li>
                    ))}
                  </ol>
                  {related.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {related.slice(0, 6).map((o) => (
                        <Button key={o.id} variant="ghost"
                          aria-label={`Open related incident ${o.id}, ${o.title}`}
                          onClick={() => setState((p) => ({ ...p, selectedId: o.id }))}>
                          {o.id} · {o.severity}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                </section>

                <section aria-label="Report export">
                  <h3 className="mb-2 font-bold">Report export</h3>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={async () => setToast(
                      await copyText(reportText(selected))
                        ? 'Incident report copied.'
                        : 'Copy failed in this browser. Use Download instead.')}>
                      Copy incident report
                    </Button>
                    <Button variant="ghost" onClick={() => {
                      download(`${selected.id}-report.txt`, reportText(selected), 'text/plain');
                      setToast(`Report downloaded: ${selected.id}-report.txt`);
                    }}>
                      Download .txt
                    </Button>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">
                    The report states clearly that the data is synthetic demo data.
                    {' '}<Badge tone="demo">SYNTHETIC</Badge>
                  </p>
                </section>
              </div>
            )}
          </Card>
        </div>

        <footer className="mt-6 flex flex-wrap justify-between gap-2 text-sm text-zinc-500">
          <span>SOC Triage Console, a static portfolio demo by Suryansh Thakur. Synthetic data only.</span>
          <span>14 visible rules · MITRE ATT&amp;CK mapping · no live SIEM</span>
        </footer>
      </PageShell>

      <AnimatePresence>
        {showHelp ? (
          <Modal title="Keyboard shortcuts" onClose={() => setShowHelp(false)}>
            <dl className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
              {SHORTCUTS.map(([key, label]) => (
                <div key={key} className="contents">
                  <dt><kbd className="rounded-md bg-zinc-800 px-2 py-1 font-mono text-xs ring-1 ring-zinc-700">{key}</kbd></dt>
                  <dd className="flex items-center text-zinc-300">{label}</dd>
                </div>
              ))}
            </dl>
            <Button variant="primary" className="mt-5 w-full" onClick={() => setShowHelp(false)}>
              Done
            </Button>
          </Modal>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {toast ? (
          <motion.p key={toast} role="status" aria-live="polite"
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl bg-zinc-100 px-4 py-3 text-center text-sm font-medium text-zinc-950 shadow-xl">
            {toast}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
