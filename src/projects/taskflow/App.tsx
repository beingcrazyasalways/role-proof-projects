'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Badge, Button, Card, DemoBadge, EmptyState, Field, Modal,
  PageShell, ProjectHeader, StatCard, inputCls,
} from '@/components/shared/ui';
import { copyText, download, todayKey, uid, useLocalStorage } from '@/lib/hooks';
import {
  DRAFT_KEY, ME_ID, PRIORITIES, QUICK_CHIPS, REST_CONTRACT, STATUS, STORE_KEY, VIEWS,
  emptyDraft, seedWorkspace, statusLabel,
  type Priority, type Quick, type SortBy, type Status, type Task,
  type TaskDraft, type View, type Workspace,
} from './data';
import {
  calendarCells, computeStats, dueInfo, filterTasks, fmtDate, memberStats,
  navCounts, parseWorkspace, projectStats, summaryText, timeAgo,
} from './logic';
import { Avatar, Chip, PriorityBadge, ProgressBar, TaskCard } from './components';

const MEMBER_COLORS = ['#c92a1d', '#2456c8', '#177a4c', '#6c3ec9', '#a35b00', '#0e7c86'];

export default function TaskFlowApp() {
  const [seed] = useState<Workspace>(() => seedWorkspace());
  const [ws, setWs] = useLocalStorage<Workspace>(STORE_KEY, seed);
  const [draft, setDraft] = useLocalStorage<TaskDraft | null>(DRAFT_KEY, null);
  const [view, setView] = useState<View>('board');
  const [query, setQuery] = useState('');
  const [fProject, setFProject] = useState('all');
  const [fStatus, setFStatus] = useState('all');
  const [fPriority, setFPriority] = useState('all');
  const [fAssignee, setFAssignee] = useState('all');
  const [sort, setSort] = useState<SortBy>('due');
  const [quick, setQuick] = useState<Quick>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [toast, setToast] = useState('');
  const [dragOver, setDragOver] = useState<Status | null>(null);
  const [cal, setCal] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [importText, setImportText] = useState('');
  const [newProject, setNewProject] = useState({ name: '', desc: '', color: '#e5484d' });
  const [newMember, setNewMember] = useState({ name: '', role: '' });
  const searchRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<TaskDraft | null>(null);
  draftRef.current = draft;
  const today = todayKey();
  const compact = ws.settings.density === 'compact';

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      const stored = raw ? (JSON.parse(raw) as Workspace) : null;
      if (stored?.settings?.defaultView) setView(stored.settings.defaultView);
    } catch { /* blocked storage, board stays */ }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const openNew = () => {
    const d = draftRef.current;
    setDraftRestored(Boolean(d && (d.title.trim() || d.desc.trim() || d.tags.trim())));
    setShowNew(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
        || el.tagName === 'SELECT' || el.isContentEditable));
      if (e.key === 'Escape') { setShowNew(false); setOpenId(null); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'n') { e.preventDefault(); openNew(); }
      else if (k === '/') { e.preventDefault(); searchRef.current?.focus(); }
      else if (k === 'b') setView('board');
      else if (k === 'l') setView('list');
      else if (k === 'c') setView('calendar');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Service layer. Each function maps to one REST endpoint in the contract
   * shown in Settings. In this demo they write to localStorage instead,
   * because no backend is deployed and the page says so. */
  const mutate = (fn: (prev: Workspace) => Workspace, activity?: string) => {
    setWs((prev) => {
      const next = fn(prev);
      if (!activity) return next;
      return {
        ...next,
        activity: [{ id: uid(), ts: Date.now(), actor: ME_ID, text: activity },
          ...next.activity].slice(0, 120),
      };
    });
  };

  const createTask = (d: TaskDraft) => {
    const task: Task = {
      id: uid(), title: d.title.trim(), desc: d.desc.trim(), projectId: d.projectId,
      assignee: d.assignee, status: d.status, priority: d.priority, due: d.due,
      tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean),
      comments: [], created: Date.now(),
    };
    mutate((p) => ({ ...p, tasks: [task, ...p.tasks] }), `created ${task.title}`);
    setDraft(null);
    setShowNew(false);
    setToast('Task added to the demo workspace.');
  };

  const updateTask = (id: string, patch: Partial<Task>, activity?: string) => {
    const task = ws.tasks.find((t) => t.id === id);
    let label = activity;
    if (!label && task && patch.status && patch.status !== task.status) {
      label = patch.status === 'done'
        ? `completed ${task.title}`
        : `moved ${task.title} to ${statusLabel(patch.status)}`;
    }
    mutate((p) => ({
      ...p,
      tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }), label);
  };

  const deleteTask = (id: string) => {
    const task = ws.tasks.find((t) => t.id === id);
    mutate((p) => ({ ...p, tasks: p.tasks.filter((t) => t.id !== id) }),
      task ? `deleted ${task.title}` : undefined);
    setOpenId(null);
    setToast('Task deleted from this browser demo.');
  };

  const duplicateTask = (id: string) => {
    const task = ws.tasks.find((t) => t.id === id);
    if (!task) return;
    const copy: Task = {
      ...task, id: uid(), title: `${task.title} (copy)`, status: 'todo',
      created: Date.now(), comments: task.comments.map((c) => ({ ...c })),
    };
    mutate((p) => ({ ...p, tasks: [copy, ...p.tasks] }), `duplicated ${task.title}`);
    setToast('Task duplicated as To do.');
  };

  const addComment = (id: string, text: string) => {
    const task = ws.tasks.find((t) => t.id === id);
    if (!task || !text.trim()) return;
    mutate((p) => ({
      ...p,
      tasks: p.tasks.map((t) => (t.id === id
        ? { ...t, comments: [...t.comments, { id: uid(), author: ME_ID, text: text.trim(), ts: Date.now() }] }
        : t)),
    }), `commented on ${task.title}`);
    setToast('Comment posted.');
  };

  const rows = useMemo(() => filterTasks(ws.tasks, ws.projects, ws.team, {
    query, projectId: fProject, status: fStatus, priority: fPriority,
    assignee: fAssignee, quick, sort, showDone: ws.settings.showDone,
  }, today), [ws, query, fProject, fStatus, fPriority, fAssignee, quick, sort, today]);

  const stats = computeStats(ws.tasks, today);
  const counts = navCounts(ws, today);
  const meta = VIEWS.find((v) => v.id === view) ?? VIEWS[0]!;
  const taskView = view === 'board' || view === 'list' || view === 'calendar';
  const openTask = ws.tasks.find((t) => t.id === openId) ?? null;
  const projectOf = (t: Task) => ws.projects.find((p) => p.id === t.projectId);
  const memberOf = (id: string) => ws.team.find((m) => m.id === id);

  const clearFilters = () => {
    setQuery(''); setFProject('all'); setFStatus('all');
    setFPriority('all'); setFAssignee('all'); setQuick('all');
  };

  const exportJson = () => {
    download('taskflow-demo-workspace.json', JSON.stringify(ws, null, 2), 'application/json');
    setToast('Workspace JSON downloaded. It contains demo data only.');
  };
  const copyJson = async () => setToast(await copyText(JSON.stringify(ws, null, 2))
    ? 'Workspace JSON copied.' : 'Copy failed in this browser. Use Export JSON instead.');
  const copySummary = async () => setToast(await copyText(summaryText(ws, today))
    ? 'Plain text summary copied.' : 'Copy failed in this browser. Use Export JSON instead.');

  const importWorkspace = (text: string) => {
    try {
      const parsed = parseWorkspace(JSON.parse(text) as unknown);
      if (!parsed) { setToast('Import failed. That file is not a TaskFlow workspace export.'); return; }
      mutate(() => parsed, 'imported a workspace JSON export');
      setImportText('');
      setView('board');
      setToast(`Imported ${parsed.tasks.length} tasks, ${parsed.projects.length} projects, ${parsed.team.length} members.`);
    } catch {
      setToast('Import failed. The file could not be read as JSON.');
    }
  };

  const draftBase: TaskDraft = draft ?? emptyDraft(ws.projects[0]?.id ?? '', ME_ID);
  const patchDraft = (patch: Partial<TaskDraft>) => setDraft({ ...draftBase, ...patch });

  return (
    <div className="min-h-screen bg-[#09090f] text-zinc-100">
      <PageShell wide>
        <ProjectHeader
          kicker="Full Stack demo"
          title="TaskFlow"
          blurb="Board, list and calendar views with drag and drop, projects, team workload, comments, activity log, draft autosave and JSON import and export. The REST contract is documented in Settings. Demo data stays in your browser, there is no deployed backend and no account."
          badge="DEMO DATA"
        />
        <div className="flex flex-col gap-5 lg:flex-row">
          <aside className="shrink-0 lg:w-60" aria-label="TaskFlow navigation">
            <div className="rounded-2xl bg-[#12121c] p-4 ring-1 ring-[#26263a]">
              <div className="mb-3 flex items-center gap-2">
                <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 font-extrabold text-white">T</span>
                <span>
                  <span className="block font-bold leading-tight">TaskFlow</span>
                  <span className="block text-xs text-zinc-400">Work, organised</span>
                </span>
              </div>
              <DemoBadge />
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Seeded sample projects and people. Everything you change is saved only in this browser.
              </p>
              <nav aria-label="TaskFlow views" className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                {VIEWS.map((v) => (
                  <button key={v.id} type="button" onClick={() => setView(v.id)}
                    aria-current={view === v.id ? 'page' : undefined}
                    className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-left text-sm font-medium transition ${
                      view === v.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-300 hover:bg-zinc-800'}`}>
                    {v.label}
                    {counts[v.id] !== '' ? (
                      <span className={`ml-auto rounded-full px-2 py-0.5 text-xs ${view === v.id ? 'bg-red-100 text-red-700' : 'bg-zinc-800 text-zinc-300'}`}>
                        {counts[v.id]}
                      </span>
                    ) : null}
                  </button>
                ))}
              </nav>
              <div className="mt-4 hidden border-t border-zinc-800 pt-3 text-xs leading-6 text-zinc-400 lg:block">
                <p className="font-semibold text-zinc-300">Shortcuts</p>
                <p><kbd>N</kbd> new task, <kbd>/</kbd> search</p>
                <p><kbd>B</kbd> board, <kbd>L</kbd> list, <kbd>C</kbd> calendar</p>
                <p><kbd>Esc</kbd> close panel</p>
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold">{meta.title}</h2>
                <p className="mt-1 max-w-xl text-sm text-zinc-400">{meta.sub}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={copySummary}>Copy summary</Button>
                <Button variant="ghost" onClick={exportJson}>Export JSON</Button>
                <Button variant="primary" onClick={openNew}>+ New task</Button>
              </div>
            </div>

            <section aria-label="Workspace stats" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              <StatCard label="Total tasks" value={stats.total} />
              <StatCard label="Open" value={stats.open} />
              <StatCard label="Done" value={stats.done} />
              <StatCard label="Overdue" value={stats.overdue} sub={stats.overdue ? 'Needs attention' : 'Nothing overdue'} />
              <StatCard label="High priority open" value={stats.highOpen} />
              <StatCard label="Due in 7 days" value={stats.dueWeek} />
            </section>
            <Card className="mt-3 !p-4">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span><strong>Overall completion</strong>{' '}
                  <span className="text-zinc-400">
                    {stats.done} of {stats.total} tasks done, {stats.inReview} waiting in review (demo workspace)
                  </span>
                </span>
                <strong>{stats.pct}%</strong>
              </div>
              <ProgressBar pct={stats.pct} label="Overall completion" />
            </Card>

            {taskView ? (
              <>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_repeat(5,auto)]">
                  <input ref={searchRef} type="search" value={query}
                    onChange={(e) => setQuery(e.target.value)} className={inputCls}
                    placeholder="Search title, description or tag. Press / to jump here"
                    aria-label="Search tasks" />
                  <select value={fProject} onChange={(e) => setFProject(e.target.value)}
                    className={inputCls} aria-label="Filter by project">
                    <option value="all">All projects</option>
                    {ws.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <select value={fStatus} onChange={(e) => setFStatus(e.target.value)}
                    className={inputCls} aria-label="Filter by status">
                    <option value="all">All status</option>
                    {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <select value={fPriority} onChange={(e) => setFPriority(e.target.value)}
                    className={inputCls} aria-label="Filter by priority">
                    <option value="all">All priority</option>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <select value={fAssignee} onChange={(e) => setFAssignee(e.target.value)}
                    className={inputCls} aria-label="Filter by person">
                    <option value="all">Everyone</option>
                    {ws.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <select value={sort} onChange={(e) => setSort(e.target.value as SortBy)}
                    className={inputCls} aria-label="Sort tasks">
                    <option value="due">Sort: due date</option>
                    <option value="priority">Sort: priority</option>
                    <option value="newest">Sort: newest</option>
                    <option value="title">Sort: title A to Z</option>
                  </select>
                </div>
                <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Quick filters">
                  {QUICK_CHIPS.map((c) => (
                    <Chip key={c.id} label={c.label} active={quick === c.id}
                      onClick={() => setQuick(c.id)} />
                  ))}
                  <span className="shrink-0 text-sm text-zinc-400" role="status">
                    {rows.length} of {ws.tasks.length} tasks shown
                  </span>
                  <Button variant="ghost" onClick={clearFilters}>Clear</Button>
                </div>
              </>
            ) : null}

            <div className="mt-4">
              {view === 'board' ? (
                rows.length === 0 && ws.tasks.length > 0 ? (
                  <EmptyState title="No tasks match"
                    hint="Try clearing the search or filters to see everything again."
                    action={<Button variant="primary" onClick={clearFilters}>Clear search and filters</Button>} />
                ) : ws.tasks.length === 0 ? (
                  <EmptyState title="No tasks yet. Add the first one."
                    hint="This workspace is empty. Add the first task and it will appear here."
                    action={<Button variant="primary" onClick={openNew}>+ New task</Button>} />
                ) : (
                  <div className="flex snap-x gap-3 overflow-x-auto pb-2 xl:grid xl:grid-cols-4 xl:overflow-visible">
                    {STATUS.map((col) => {
                      const colTasks = rows.filter((t) => t.status === col.id);
                      return (
                        <section key={col.id} aria-label={`${col.label} column, ${colTasks.length} tasks`}
                          onDragOver={(e) => { e.preventDefault(); setDragOver(col.id); }}
                          onDragLeave={() => setDragOver(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragOver(null);
                            const id = e.dataTransfer.getData('text/plain');
                            if (id) updateTask(id, { status: col.id });
                          }}
                          className={`min-w-[270px] flex-1 snap-start rounded-2xl bg-[#12121c] p-3 ring-1 transition ${
                            dragOver === col.id ? 'ring-2 ring-amber-400' : 'ring-[#26263a]'}`}>
                          <h3 className="mb-3 flex items-center gap-2 px-1 font-bold">
                            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: col.color }} />
                            {col.label}
                            <span className="ml-auto rounded-full bg-zinc-800 px-2 py-0.5 text-xs">{colTasks.length}</span>
                          </h3>
                          <div className="flex flex-col gap-2.5">
                            {colTasks.map((t) => (
                              <TaskCard key={t.id} task={t} project={projectOf(t)}
                                member={memberOf(t.assignee)} today={today}
                                compact={compact} onOpen={setOpenId} />
                            ))}
                            {colTasks.length === 0 ? (
                              <p className="rounded-xl border border-dashed border-zinc-700 px-3 py-6 text-center text-sm text-zinc-500">
                                Nothing here. Drag a card in, or add a task.
                              </p>
                            ) : null}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )
              ) : null}

              {view === 'list' ? (
                rows.length === 0 ? (
                  <EmptyState title={ws.tasks.length ? 'No tasks match' : 'No tasks yet. Add the first one.'}
                    hint={ws.tasks.length
                      ? 'Try clearing the search or filters to see everything again.'
                      : 'This workspace is empty. Add the first task and it will appear here.'}
                    action={ws.tasks.length
                      ? <Button variant="primary" onClick={clearFilters}>Clear search and filters</Button>
                      : <Button variant="primary" onClick={openNew}>+ New task</Button>} />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {rows.map((t) => {
                      const due = dueInfo(t.due, today);
                      return (
                        <li key={t.id} className={`flex items-center gap-3 rounded-xl bg-[#12121c] ring-1 ring-[#26263a] ${compact ? 'p-2' : 'p-3'}`}>
                          <input type="checkbox" checked={t.status === 'done'}
                            aria-label={`Mark ${t.title} as ${t.status === 'done' ? 'to do' : 'done'}`}
                            onChange={(e) => updateTask(t.id, { status: e.target.checked ? 'done' : 'todo' })}
                            className="h-6 w-6 shrink-0 accent-emerald-400" />
                          <button type="button" onClick={() => setOpenId(t.id)}
                            className="min-h-11 min-w-0 flex-1 text-left">
                            <span className={`block truncate font-semibold ${t.status === 'done' ? 'text-zinc-400 line-through' : ''}`}>
                              {t.title}
                            </span>
                            <span className="block truncate text-sm text-zinc-400">
                              {projectOf(t)?.name ?? 'No project'} · {memberOf(t.assignee)?.name ?? 'Unassigned'} ·{' '}
                              <span className={due.tone === 'overdue' && t.status !== 'done' ? 'font-semibold text-red-300' : ''}>{due.label}</span>
                            </span>
                          </button>
                          <span className="hidden sm:inline-flex"><Badge>{statusLabel(t.status)}</Badge></span>
                          <PriorityBadge priority={t.priority} />
                          <Button variant="danger" aria-label={`Delete ${t.title}`}
                            onClick={() => {
                              if (window.confirm('Delete this task? This only affects the demo data in your browser.')) deleteTask(t.id);
                            }}>
                            Delete
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : null}

              {view === 'calendar' ? (
                <Card>
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <h3 className="mr-auto text-lg font-bold">
                      {new Date(Date.UTC(cal.y, cal.m, 1)).toLocaleDateString('en-IN',
                        { month: 'long', year: 'numeric', timeZone: 'UTC' })}
                    </h3>
                    <Button variant="ghost" aria-label="Previous month"
                      onClick={() => setCal((c) => ({ y: c.m === 0 ? c.y - 1 : c.y, m: c.m === 0 ? 11 : c.m - 1 }))}>
                      Previous
                    </Button>
                    <Button variant="ghost"
                      onClick={() => { const d = new Date(); setCal({ y: d.getFullYear(), m: d.getMonth() }); }}>
                      Today
                    </Button>
                    <Button variant="ghost" aria-label="Next month"
                      onClick={() => setCal((c) => ({ y: c.m === 11 ? c.y + 1 : c.y, m: c.m === 11 ? 0 : c.m + 1 }))}>
                      Next
                    </Button>
                  </div>
                  <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-zinc-400" aria-hidden="true">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarCells(cal.y, cal.m).map((iso, i) => {
                      if (!iso) return <div key={`blank-${i}`} aria-hidden="true" />;
                      const dayTasks = rows.filter((t) => t.due === iso);
                      const isToday = iso === today;
                      return (
                        <div key={iso}
                          className={`min-h-[76px] rounded-lg p-1.5 ring-1 sm:min-h-[96px] ${
                            isToday ? 'bg-amber-400/10 ring-amber-400' : 'bg-zinc-900/60 ring-zinc-800'}`}
                          aria-label={`${fmtDate(iso)}${isToday ? ', today' : ''}, ${dayTasks.length} tasks due`}>
                          <span className={`text-xs font-bold ${isToday ? 'text-amber-300' : 'text-zinc-400'}`}>
                            {Number(iso.slice(8, 10))}{isToday ? ' · today' : ''}
                          </span>
                          <div className="mt-1 flex flex-col gap-1">
                            {dayTasks.slice(0, 3).map((t) => (
                              <button key={t.id} type="button" onClick={() => setOpenId(t.id)}
                                className={`min-h-11 truncate rounded-md px-1.5 py-1 text-left text-[11px] font-medium leading-tight text-white sm:min-h-0 ${
                                  iso < today && t.status !== 'done' ? 'ring-1 ring-red-400' : ''} ${t.status === 'done' ? 'opacity-50 line-through' : ''}`}
                                style={{ background: projectOf(t)?.color ?? '#52525b' }}
                                aria-label={`Open ${t.title}, due ${fmtDate(iso)}`}>
                                {t.title}
                              </button>
                            ))}
                            {dayTasks.length > 3 ? (
                              <span className="text-[11px] text-zinc-400">+{dayTasks.length - 3} more</span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-zinc-400" aria-label="Project colour legend">
                    {ws.projects.map((p) => (
                      <span key={p.id} className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                        {p.name}
                      </span>
                    ))}
                    <span>Red ring means overdue and not done.</span>
                  </div>
                  {rows.length === 0 ? (
                    <p className="mt-3 text-sm text-zinc-400">
                      No tasks match the current filters, so the calendar is empty.
                    </p>
                  ) : null}
                </Card>
              ) : null}

              {view === 'projects' ? (
                <div className="flex flex-col gap-4">
                  {ws.projects.length === 0 ? (
                    <EmptyState title="No projects yet"
                      hint="Add the first demo project with the form below." />
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {ws.projects.map((p) => {
                        const ps = projectStats(ws.tasks, p.id, today);
                        return (
                          <Card key={p.id}>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="flex items-center gap-2 font-bold">
                                <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ background: p.color }} />
                                {p.name}
                              </h3>
                              <DemoBadge label="DEMO" />
                            </div>
                            <p className="mt-1 text-sm text-zinc-400">{p.desc || 'Demo project.'}</p>
                            <div className="mt-3"><ProgressBar pct={ps.pct} label={`${p.name} completion`} /></div>
                            <p className="mt-2 text-sm text-zinc-300">
                              {ps.done}/{ps.total} done ({ps.pct}%) · {ps.open} open ·{' '}
                              <span className={ps.overdue ? 'font-semibold text-red-300' : ''}>{ps.overdue} overdue</span>
                              {ps.nextDue ? ` · next due ${fmtDate(ps.nextDue)}` : ' · nothing upcoming'}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button variant="ghost" onClick={() => { setFProject(p.id); setView('board'); }}>
                                View its tasks
                              </Button>
                              <Button variant="danger" aria-label={`Delete project ${p.name}`}
                                onClick={() => {
                                  const n = ws.tasks.filter((t) => t.projectId === p.id).length;
                                  const ok = window.confirm(n
                                    ? `${p.name} has ${n} tasks. Delete the project and its tasks from this demo?`
                                    : `Delete project ${p.name}?`);
                                  if (!ok) return;
                                  mutate((prev) => ({
                                    ...prev,
                                    projects: prev.projects.filter((x) => x.id !== p.id),
                                    tasks: prev.tasks.filter((t) => t.projectId !== p.id),
                                  }), `deleted project ${p.name}`);
                                  setToast('Project deleted from this browser demo.');
                                }}>
                                Delete
                              </Button>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                  <Card>
                    <h3 className="mb-3 font-bold">Add a demo project</h3>
                    <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newProject.name.trim()) return;
                        const p = { id: uid(), name: newProject.name.trim(), desc: newProject.desc.trim(), color: newProject.color };
                        mutate((prev) => ({ ...prev, projects: [...prev.projects, p] }), `created project ${p.name}`);
                        setNewProject({ name: '', desc: '', color: '#e5484d' });
                        setToast('Project added to the demo workspace.');
                      }}>
                      <Field label="Project name">
                        <input required maxLength={60} value={newProject.name} className={inputCls}
                          placeholder="For example: Spring launch"
                          onChange={(e) => setNewProject({ ...newProject, name: e.target.value })} />
                      </Field>
                      <Field label="Description">
                        <input maxLength={120} value={newProject.desc} className={inputCls}
                          placeholder="What is this project for?"
                          onChange={(e) => setNewProject({ ...newProject, desc: e.target.value })} />
                      </Field>
                      <Field label="Colour">
                        <input type="color" value={newProject.color} aria-label="Project colour"
                          className="min-h-11 w-16 cursor-pointer rounded-xl bg-zinc-900 p-1 ring-1 ring-zinc-700"
                          onChange={(e) => setNewProject({ ...newProject, color: e.target.value })} />
                      </Field>
                      <div className="flex items-end">
                        <Button variant="primary" type="submit">Add project</Button>
                      </div>
                    </form>
                  </Card>
                </div>
              ) : null}

              {view === 'team' ? (
                <div className="flex flex-col gap-4">
                  {ws.team.length === 0 ? (
                    <EmptyState title="No team members yet"
                      hint="Add a demo member with the form below. No invite is sent." />
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {ws.team.map((m) => {
                        const maxOpen = Math.max(1, ...ws.team.map(
                          (x) => ws.tasks.filter((t) => t.assignee === x.id && t.status !== 'done').length));
                        const ms = memberStats(ws.tasks, m.id, today, maxOpen);
                        return (
                          <Card key={m.id}>
                            <div className="flex items-center gap-3">
                              <Avatar member={m} size="h-11 w-11 text-sm" />
                              <div className="min-w-0">
                                <h3 className="truncate font-bold">{m.name}{m.id === ME_ID ? ' (you, demo)' : ''}</h3>
                                <p className="truncate text-sm text-zinc-400">{m.role}</p>
                              </div>
                            </div>
                            <div className="mt-3" aria-label={`Workload for ${m.name}`}>
                              <ProgressBar pct={ms.loadPct} label={`${m.name} open workload`} />
                            </div>
                            <p className="mt-2 text-sm text-zinc-300">
                              {ms.open} open · {ms.high} high priority ·{' '}
                              <span className={ms.overdue ? 'font-semibold text-red-300' : ''}>{ms.overdue} overdue</span>
                              {' '}· {ms.done} completed
                            </p>
                            <Button variant="ghost" className="mt-3"
                              onClick={() => { setFAssignee(m.id); setView('list'); }}>
                              View their tasks
                            </Button>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                  <Card>
                    <h3 className="mb-1 font-bold">Add a demo member</h3>
                    <p className="mb-3 text-sm text-zinc-400">Demo only. No invite is ever sent and no account is created.</p>
                    <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newMember.name.trim()) return;
                        const m = {
                          id: uid(), name: newMember.name.trim(),
                          role: `${newMember.role.trim() || 'Team member'} (demo)`,
                          color: MEMBER_COLORS[ws.team.length % MEMBER_COLORS.length]!,
                        };
                        mutate((prev) => ({ ...prev, team: [...prev.team, m] }), `added team member ${m.name}`);
                        setNewMember({ name: '', role: '' });
                        setToast('Team member added. No invite was sent, this is a demo.');
                      }}>
                      <Field label="Name">
                        <input required maxLength={60} value={newMember.name} className={inputCls}
                          placeholder="For example: Sana Khan"
                          onChange={(e) => setNewMember({ ...newMember, name: e.target.value })} />
                      </Field>
                      <Field label="Role">
                        <input maxLength={60} value={newMember.role} className={inputCls}
                          placeholder="For example: Support"
                          onChange={(e) => setNewMember({ ...newMember, role: e.target.value })} />
                      </Field>
                      <div className="flex items-end">
                        <Button variant="primary" type="submit">Add member</Button>
                      </div>
                    </form>
                  </Card>
                </div>
              ) : null}

              {view === 'activity' ? (
                ws.activity.length === 0 ? (
                  <EmptyState title="No activity yet"
                    hint="Create, move or comment on a task and it will be recorded here."
                    action={<Button variant="primary" onClick={openNew}>+ New task</Button>} />
                ) : (
                  <Card>
                    <p className="mb-3 text-sm text-zinc-400">
                      Latest {ws.activity.length} events, capped at 120. Stored in this browser only.
                    </p>
                    <ul className="flex flex-col divide-y divide-zinc-800">
                      {ws.activity.map((a) => (
                        <li key={a.id} className="flex items-center gap-3 py-2.5">
                          <Avatar member={memberOf(a.actor)} size="h-8 w-8 text-xs" />
                          <p className="min-w-0 flex-1 text-sm">
                            <strong>{memberOf(a.actor)?.name ?? 'Someone'}</strong> {a.text}
                          </p>
                          <span className="shrink-0 text-xs text-zinc-500">{timeAgo(a.ts)}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )
              ) : null}

              {view === 'settings' ? (
                <div className="flex flex-col gap-4">
                  <Card>
                    <h3 className="mb-3 font-bold">Workspace settings</h3>
                    <div className="flex flex-col gap-3">
                      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                        <span>Compact density<small className="block text-zinc-400">Tighter cards and rows.</small></span>
                        <input type="checkbox" className="h-6 w-6 accent-amber-400"
                          checked={compact}
                          onChange={(e) => mutate((p) => ({
                            ...p, settings: { ...p.settings, density: e.target.checked ? 'compact' : 'comfortable' },
                          }))} />
                      </label>
                      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                        <span>Show completed tasks<small className="block text-zinc-400">Turn off to focus on open work.</small></span>
                        <input type="checkbox" className="h-6 w-6 accent-amber-400"
                          checked={ws.settings.showDone}
                          onChange={(e) => mutate((p) => ({
                            ...p, settings: { ...p.settings, showDone: e.target.checked },
                          }))} />
                      </label>
                      <Field label="Default view on load">
                        <select value={ws.settings.defaultView} className={inputCls}
                          onChange={(e) => {
                            mutate((p) => ({
                              ...p, settings: { ...p.settings, defaultView: e.target.value as View },
                            }));
                            setToast('Default view saved in this browser.');
                          }}>
                          {VIEWS.slice(0, 3).map((v) => (
                            <option key={v.id} value={v.id}>{v.label}</option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  </Card>

                  <Card>
                    <h3 className="mb-1 font-bold">Export and import</h3>
                    <p className="mb-3 text-sm text-zinc-400">
                      Your changes live only in this browser. Export the JSON to keep a copy,
                      and import a previous export to restore it. Nothing is uploaded anywhere.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="ghost" onClick={exportJson}>Export JSON</Button>
                      <Button variant="ghost" onClick={copyJson}>Copy JSON</Button>
                      <Button variant="ghost" onClick={copySummary}>Copy plain text summary</Button>
                    </div>
                    <div className="mt-4 grid gap-3">
                      <Field label="Import a previous export (file)">
                        <input type="file" accept="application/json,.json" className={inputCls}
                          aria-label="Import workspace JSON file"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void file.text().then(importWorkspace);
                            e.target.value = '';
                          }} />
                      </Field>
                      <Field label="Or paste workspace JSON">
                        <textarea value={importText} rows={4} className={inputCls}
                          placeholder="Paste a TaskFlow workspace export here"
                          onChange={(e) => setImportText(e.target.value)} />
                      </Field>
                      <div>
                        <Button variant="primary" disabled={!importText.trim()}
                          onClick={() => importWorkspace(importText)}>
                          Import pasted JSON
                        </Button>
                      </div>
                    </div>
                  </Card>

                  <Card>
                    <h3 className="mb-1 font-bold">Reset demo</h3>
                    <p className="mb-3 text-sm text-zinc-400">
                      Restore the original seeded demo workspace: 4 projects, 5 members, 15 tasks.
                      Your changes in this browser will be replaced. Export first if you want to keep them.
                    </p>
                    <Button variant="danger" onClick={() => {
                      if (!window.confirm('Reset to the original demo data? Your changes in this browser will be replaced.')) return;
                      setWs(seedWorkspace());
                      setDraft(null);
                      clearFilters();
                      setView('board');
                      setToast('Demo data restored.');
                    }}>
                      Reset to demo seed
                    </Button>
                  </Card>

                  <Card>
                    <h3 className="mb-1 font-bold">REST contract, documented honestly</h3>
                    <p className="mb-3 text-sm text-zinc-400">
                      There is no deployed backend behind this demo and it does not claim one.
                      The service functions in this app are the only code that mutates state, and
                      each one maps to an endpoint below. Point them at a real Node or Python API
                      and the interface stays the same. A production version would add authentication,
                      per user workspaces, a database, server side validation, real invites,
                      attachments and notifications. None of that exists here.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-zinc-700 text-zinc-400">
                            <th scope="col" className="py-2 pr-3">Method</th>
                            <th scope="col" className="py-2 pr-3">Endpoint</th>
                            <th scope="col" className="py-2">Purpose</th>
                          </tr>
                        </thead>
                        <tbody>
                          {REST_CONTRACT.map((r) => (
                            <tr key={`${r.method} ${r.path}`} className="border-b border-zinc-800">
                              <td className="py-2 pr-3"><Badge tone="blue">{r.method}</Badge></td>
                              <td className="py-2 pr-3 font-mono text-xs">{r.path}</td>
                              <td className="py-2 text-zinc-300">{r.purpose}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              ) : null}
            </div>

            <Card className="mt-5">
              <h3 className="font-bold">How this demo is built, honestly</h3>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                There is no deployed backend behind this page and no account. State lives in one
                object and persists to localStorage on this device, so refresh, backgrounding or
                closing the tab loses nothing. The service functions
                (<code className="text-zinc-200"> createTask</code>,
                <code className="text-zinc-200"> updateTask</code>,
                <code className="text-zinc-200"> deleteTask</code>,
                <code className="text-zinc-200"> addComment</code>) are the only code that mutates
                state, and each one maps to a REST endpoint documented in Settings. No invite is
                ever sent and no data leaves the device unless you export the JSON yourself.
              </p>
            </Card>
          </div>
        </div>
      </PageShell>

      <AnimatePresence>
        {showNew ? (
          <Modal title="New task" onClose={() => setShowNew(false)}>
            <p className="mb-4 text-sm text-zinc-400" role="status">
              {draftRestored
                ? 'Draft restored from your last session. It autosaved as you typed, so closing by accident lost nothing.'
                : 'Draft autosaves as you type, so closing this by accident loses nothing.'}
            </p>
            <form className="flex flex-col gap-3"
              onSubmit={(e) => { e.preventDefault(); if (draftBase.title.trim()) createTask(draftBase); }}>
              <Field label="Title">
                <input required maxLength={120} value={draftBase.title} className={inputCls}
                  placeholder="For example: Ship the portfolio update" autoFocus
                  onChange={(e) => patchDraft({ title: e.target.value })} />
              </Field>
              <Field label="Description">
                <textarea value={draftBase.desc} rows={3} className={inputCls}
                  placeholder="What does done look like?"
                  onChange={(e) => patchDraft({ desc: e.target.value })} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Project">
                  <select value={draftBase.projectId} className={inputCls}
                    onChange={(e) => patchDraft({ projectId: e.target.value })}>
                    {ws.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Assign to">
                  <select value={draftBase.assignee} className={inputCls}
                    onChange={(e) => patchDraft({ assignee: e.target.value })}>
                    {ws.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </Field>
                <Field label="Priority">
                  <select value={draftBase.priority} className={inputCls}
                    onChange={(e) => patchDraft({ priority: e.target.value as Priority })}>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select value={draftBase.status} className={inputCls}
                    onChange={(e) => patchDraft({ status: e.target.value as Status })}>
                    {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </Field>
                <Field label="Due date">
                  <input type="date" value={draftBase.due} className={inputCls}
                    onChange={(e) => patchDraft({ due: e.target.value })} />
                </Field>
                <Field label="Tags (comma separated)">
                  <input value={draftBase.tags} className={inputCls} placeholder="design, launch"
                    onChange={(e) => patchDraft({ tags: e.target.value })} />
                </Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" type="submit" className="flex-1">Add task</Button>
                {draft ? (
                  <Button variant="ghost" onClick={() => { setDraft(null); setDraftRestored(false); }}>
                    Discard draft
                  </Button>
                ) : null}
              </div>
            </form>
          </Modal>
        ) : null}

        {openTask ? (
          <div className="fixed inset-0 z-50 bg-black/70" role="presentation"
            onClick={() => setOpenId(null)}>
            <motion.aside
              initial={{ x: 48, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
              exit={{ x: 48, opacity: 0 }}
              role="dialog" aria-modal="true" aria-label={`Task details: ${openTask.title}`}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-0 h-full w-full overflow-y-auto bg-[#151522] p-5 ring-1 ring-zinc-700 sm:w-[440px]">
              <TaskDrawer
                key={openTask.id}
                task={openTask}
                ws={ws}
                today={today}
                onClose={() => setOpenId(null)}
                onSave={(patch) => {
                  updateTask(openTask.id, patch,
                    patch.status && patch.status !== openTask.status ? undefined : `updated ${patch.title ?? openTask.title}`);
                  setToast('Task saved.');
                }}
                onDuplicate={() => duplicateTask(openTask.id)}
                onDelete={() => {
                  if (window.confirm('Delete this task? This only affects the demo data in your browser.')) {
                    deleteTask(openTask.id);
                  }
                }}
                onComment={(text) => addComment(openTask.id, text)}
              />
            </motion.aside>
          </div>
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

interface DrawerProps {
  task: Task; ws: Workspace; today: string;
  onClose: () => void; onSave: (patch: Partial<Task>) => void;
  onDuplicate: () => void; onDelete: () => void; onComment: (text: string) => void;
}

function TaskDrawer({ task, ws, today, onClose, onSave, onDuplicate, onDelete, onComment }: DrawerProps) {
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.desc);
  const [status, setStatus] = useState<Status>(task.status);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [projectId, setProjectId] = useState(task.projectId);
  const [assignee, setAssignee] = useState(task.assignee);
  const [due, setDue] = useState(task.due);
  const [tags, setTags] = useState(task.tags.join(', '));
  const [comment, setComment] = useState('');
  const dueLabel = dueInfo(task.due, today);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <DemoBadge label="DEMO TASK" />
          <h2 className="mt-2 text-xl font-extrabold leading-snug">{task.title}</h2>
          <p className="mt-1 text-sm text-zinc-400">
            {statusLabel(task.status)} · {dueLabel.label} · created {timeAgo(task.created)}
          </p>
        </div>
        <Button variant="ghost" onClick={onClose} aria-label="Close task details">Close</Button>
      </div>

      <form className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({
            title: title.trim(), desc: desc.trim(), status, priority, projectId,
            assignee, due, tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
          });
        }}>
        <Field label="Title">
          <input required maxLength={120} value={title} className={inputCls}
            onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Description">
          <textarea value={desc} rows={3} className={inputCls}
            onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Status">
            <select value={status} className={inputCls}
              onChange={(e) => setStatus(e.target.value as Status)}>
              {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Priority">
            <select value={priority} className={inputCls}
              onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Project">
            <select value={projectId} className={inputCls}
              onChange={(e) => setProjectId(e.target.value)}>
              {ws.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Assign to">
            <select value={assignee} className={inputCls}
              onChange={(e) => setAssignee(e.target.value)}>
              {ws.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Due date">
            <input type="date" value={due} className={inputCls}
              onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Tags (comma separated)">
            <input value={tags} className={inputCls}
              onChange={(e) => setTags(e.target.value)} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" type="submit">Save changes</Button>
          <Button variant="ghost" onClick={onDuplicate}>Duplicate</Button>
          <Button variant="danger" onClick={onDelete}>Delete</Button>
        </div>
      </form>

      <section aria-label="Comments" className="border-t border-zinc-800 pt-4">
        <h3 className="font-bold">
          Comments ({task.comments.length})
        </h3>
        {task.comments.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-400">
            No comments yet. Add the first update below.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {task.comments.map((c) => {
              const author = ws.team.find((m) => m.id === c.author);
              return (
                <li key={c.id} className="flex gap-2.5">
                  <Avatar member={author} size="h-8 w-8 text-xs" />
                  <div className="min-w-0 rounded-xl bg-zinc-900 px-3 py-2 ring-1 ring-zinc-800">
                    <p className="text-xs text-zinc-400">
                      <strong className="text-zinc-200">{author?.name ?? 'Demo member'}</strong>
                      {' '}· {timeAgo(c.ts)}
                    </p>
                    <p className="mt-0.5 text-sm">{c.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <form className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!comment.trim()) return;
            onComment(comment);
            setComment('');
          }}>
          <Field label="Add a comment as Aarav Mehta (demo)">
            <textarea value={comment} rows={2} className={inputCls}
              placeholder="What changed, what is blocked, what is next?"
              onChange={(e) => setComment(e.target.value)} />
          </Field>
          <div>
            <Button variant="primary" type="submit" disabled={!comment.trim()}>
              Post comment
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
