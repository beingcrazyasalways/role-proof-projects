/** Pure TaskFlow logic: stats, filtering, sorting, dates, import validation.
 * No React, no storage, so every function is unit tested directly. */
import {
  ME_ID, statusLabel,
  type Member, type Priority, type Project, type Quick, type SortBy,
  type Task, type Workspace,
} from './data';

export const PRIO_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };
const DAY = 86400000;

export const isoDay = (d: Date): string => d.toISOString().slice(0, 10);
export const addDays = (iso: string, days: number): string =>
  isoDay(new Date(Date.parse(`${iso}T12:00:00Z`) + days * DAY));

export function fmtDate(iso: string): string {
  if (!iso) return 'No due date';
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export interface DueInfo { label: string; tone: 'overdue' | 'today' | 'plain' }
export function dueInfo(iso: string, today: string): DueInfo {
  if (!iso) return { label: 'No due date', tone: 'plain' };
  const diff = Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
  if (diff < 0) return { label: `Overdue by ${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'day' : 'days'}`, tone: 'overdue' };
  if (diff === 0) return { label: 'Due today', tone: 'today' };
  if (diff === 1) return { label: 'Due tomorrow', tone: 'today' };
  return { label: `Due ${fmtDate(iso)}`, tone: 'plain' };
}

export function timeAgo(ts: number, now: number = Date.now()): string {
  const s = Math.max(1, Math.floor((now - ts) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
}

export const initials = (name: string): string =>
  name.split(/\s+/).map((w) => w[0] ?? '').slice(0, 2).join('').toUpperCase() || '?';

export interface Stats {
  total: number; open: number; done: number; overdue: number;
  highOpen: number; dueWeek: number; inReview: number; pct: number;
}
export function computeStats(tasks: Task[], today: string): Stats {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const weekEnd = addDays(today, 7);
  return {
    total,
    open: total - done,
    done,
    overdue: tasks.filter((t) => t.due && t.due < today && t.status !== 'done').length,
    highOpen: tasks.filter((t) => t.priority === 'High' && t.status !== 'done').length,
    dueWeek: tasks.filter((t) => t.due && t.due >= today && t.due <= weekEnd && t.status !== 'done').length,
    inReview: tasks.filter((t) => t.status === 'review').length,
    pct: total ? Math.round((done / total) * 100) : 0,
  };
}

/** Live sidebar counts, same definitions as the original demo. */
export function navCounts(ws: Workspace, today: string): Record<string, number | ''> {
  return {
    board: ws.tasks.filter((t) => t.status !== 'done').length,
    list: ws.tasks.length,
    calendar: ws.tasks.filter((t) => t.due && t.due >= today && t.status !== 'done').length,
    projects: ws.projects.length,
    team: ws.team.length,
    activity: ws.activity.length,
    settings: '',
  };
}

export interface TaskFilters {
  query: string; projectId: string; status: string; priority: string;
  assignee: string; quick: Quick; sort: SortBy; showDone: boolean;
}

export function filterTasks(
  tasks: Task[], projects: Project[], team: Member[], f: TaskFilters, today: string,
): Task[] {
  const q = f.query.trim().toLowerCase();
  const weekEnd = addDays(today, 7);
  const rows = tasks.filter((t) => {
    if (!f.showDone && t.status === 'done') return false;
    if (f.projectId !== 'all' && t.projectId !== f.projectId) return false;
    if (f.status !== 'all' && t.status !== f.status) return false;
    if (f.priority !== 'all' && t.priority !== f.priority) return false;
    if (f.assignee !== 'all' && t.assignee !== f.assignee) return false;
    if (f.quick === 'mine' && t.assignee !== ME_ID) return false;
    if (f.quick === 'overdue' && !(t.due && t.due < today && t.status !== 'done')) return false;
    if (f.quick === 'today' && t.due !== today) return false;
    if (f.quick === 'week' && !(t.due && t.due >= today && t.due <= weekEnd)) return false;
    if (f.quick === 'high' && t.priority !== 'High') return false;
    if (q) {
      const project = projects.find((p) => p.id === t.projectId)?.name ?? '';
      const person = team.find((m) => m.id === t.assignee)?.name ?? '';
      const hay = [t.title, t.desc, t.tags.join(' '), project, person, statusLabel(t.status)]
        .join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return sortTasks(rows, f.sort);
}

export function sortTasks(tasks: Task[], sort: SortBy): Task[] {
  const rows = [...tasks];
  if (sort === 'priority') rows.sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || (a.due || '9999').localeCompare(b.due || '9999'));
  else if (sort === 'newest') rows.sort((a, b) => b.created - a.created);
  else if (sort === 'title') rows.sort((a, b) => a.title.localeCompare(b.title));
  else rows.sort((a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99') || PRIO_RANK[a.priority] - PRIO_RANK[b.priority]);
  return rows;
}

export interface ProjectStats { total: number; done: number; open: number; overdue: number; nextDue: string; pct: number }
export function projectStats(tasks: Task[], projectId: string, today: string): ProjectStats {
  const mine = tasks.filter((t) => t.projectId === projectId);
  const done = mine.filter((t) => t.status === 'done').length;
  const upcoming = mine.filter((t) => t.due && t.due >= today && t.status !== 'done')
    .map((t) => t.due).sort();
  return {
    total: mine.length, done, open: mine.length - done,
    overdue: mine.filter((t) => t.due && t.due < today && t.status !== 'done').length,
    nextDue: upcoming[0] ?? '',
    pct: mine.length ? Math.round((done / mine.length) * 100) : 0,
  };
}

export interface MemberStats { total: number; open: number; high: number; overdue: number; done: number; loadPct: number }
export function memberStats(tasks: Task[], memberId: string, today: string, maxOpen: number): MemberStats {
  const mine = tasks.filter((t) => t.assignee === memberId);
  const open = mine.filter((t) => t.status !== 'done').length;
  return {
    total: mine.length, open,
    high: mine.filter((t) => t.priority === 'High' && t.status !== 'done').length,
    overdue: mine.filter((t) => t.due && t.due < today && t.status !== 'done').length,
    done: mine.filter((t) => t.status === 'done').length,
    loadPct: maxOpen ? Math.round((open / maxOpen) * 100) : 0,
  };
}

/** Month grid cells: leading blanks then YYYY-MM-DD strings. Weeks start Monday. */
export function calendarCells(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(isoDay(new Date(Date.UTC(year, month, d))));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function summaryText(ws: Workspace, today: string): string {
  const s = computeStats(ws.tasks, today);
  const lines = [
    'TaskFlow demo workspace summary (demo data, stored in this browser only)',
    `Total ${s.total}, open ${s.open}, done ${s.done} (${s.pct}%), overdue ${s.overdue}, high priority open ${s.highOpen}, due in 7 days ${s.dueWeek}`,
    '',
    ...ws.projects.map((p) => {
      const ps = projectStats(ws.tasks, p.id, today);
      return `${p.name}: ${ps.done}/${ps.total} done, ${ps.open} open, ${ps.overdue} overdue`;
    }),
    '',
    'Open tasks:',
    ...sortTasks(ws.tasks.filter((t) => t.status !== 'done'), 'due').map((t) => {
      const who = ws.team.find((m) => m.id === t.assignee)?.name ?? 'Unassigned';
      return `- [${t.priority}] ${t.title} (${statusLabel(t.status)}, ${who}, ${dueInfo(t.due, today).label})`;
    }),
  ];
  return lines.join('\n');
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Validate an imported workspace export. Returns null when the shape is wrong. */
export function parseWorkspace(raw: unknown): Workspace | null {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.projects) || !Array.isArray(raw.team) || !Array.isArray(raw.tasks)) return null;
  const tasksOk = raw.tasks.every((t) => isRecord(t)
    && typeof t.id === 'string' && typeof t.title === 'string'
    && ['todo', 'inprogress', 'review', 'done'].includes(String(t.status))
    && ['High', 'Medium', 'Low'].includes(String(t.priority)));
  if (!tasksOk) return null;
  const ws = raw as unknown as Workspace;
  return {
    projects: ws.projects, team: ws.team,
    tasks: ws.tasks.map((t) => ({
      ...t, desc: t.desc ?? '', due: t.due ?? '', tags: Array.isArray(t.tags) ? t.tags : [],
      comments: Array.isArray(t.comments) ? t.comments : [], created: t.created ?? Date.now(),
    })),
    activity: Array.isArray(ws.activity) ? ws.activity : [],
    settings: {
      density: ws.settings?.density === 'compact' ? 'compact' : 'comfortable',
      showDone: ws.settings?.showDone !== false,
      defaultView: ws.settings?.defaultView ?? 'board',
    },
  };
}
