/** TaskFlow demo data. Seeded sample workspace, labelled demo on screen.
 * There is no deployed backend. Everything is stored in this browser only. */

export type Status = 'todo' | 'inprogress' | 'review' | 'done';
export type Priority = 'High' | 'Medium' | 'Low';
export type View = 'board' | 'list' | 'calendar' | 'projects' | 'team' | 'activity' | 'settings';
export type Quick = 'all' | 'mine' | 'overdue' | 'today' | 'week' | 'high';
export type SortBy = 'due' | 'priority' | 'newest' | 'title';

export interface Project { id: string; name: string; desc: string; color: string }
export interface Member { id: string; name: string; role: string; color: string }
export interface TaskComment { id: string; author: string; text: string; ts: number }
export interface Task {
  id: string; title: string; desc: string; projectId: string; assignee: string;
  status: Status; priority: Priority; due: string; tags: string[];
  comments: TaskComment[]; created: number;
}
export interface ActivityEvent { id: string; ts: number; actor: string; text: string }
export interface Settings { density: 'comfortable' | 'compact'; showDone: boolean; defaultView: View }
export interface Workspace {
  projects: Project[]; team: Member[]; tasks: Task[];
  activity: ActivityEvent[]; settings: Settings;
}
export interface TaskDraft {
  title: string; desc: string; projectId: string; assignee: string;
  priority: Priority; status: Status; due: string; tags: string;
}

export const STATUS: { id: Status; label: string; color: string }[] = [
  { id: 'todo', label: 'To do', color: '#f59e0b' },
  { id: 'inprogress', label: 'In progress', color: '#38bdf8' },
  { id: 'review', label: 'In review', color: '#a78bfa' },
  { id: 'done', label: 'Done', color: '#34d399' },
];
export const statusLabel = (id: Status): string => STATUS.find((s) => s.id === id)?.label ?? id;
export const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];
export const ME_ID = 'm1';
export const STORE_KEY = 'taskflow-flagship-v3-react';
export const DRAFT_KEY = 'taskflow-flagship-draft-v3-react';

export const VIEWS: { id: View; label: string; title: string; sub: string }[] = [
  { id: 'board', label: 'Board', title: 'Board', sub: 'Drag cards between columns, or tap a card to open it. Demo workspace, saved in your browser.' },
  { id: 'list', label: 'List', title: 'List', sub: 'Every matching task in one scannable list. Tick to complete, tap to open.' },
  { id: 'calendar', label: 'Calendar', title: 'Calendar', sub: 'Tasks on their due dates. Overdue and today are highlighted.' },
  { id: 'projects', label: 'Projects', title: 'Projects', sub: 'Demo projects with live completion, open, overdue and next due counts.' },
  { id: 'team', label: 'Team', title: 'Team', sub: 'Demo members with live workload. No invite is ever sent from this demo.' },
  { id: 'activity', label: 'Activity', title: 'Activity', sub: 'Creates, moves, completions, comments, deletes and imports, newest first.' },
  { id: 'settings', label: 'Settings', title: 'Settings', sub: 'Density, visibility, default view, import, export and the honest backend note.' },
];

export const QUICK_CHIPS: { id: Quick; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Assigned to me' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'today', label: 'Due today' },
  { id: 'week', label: 'Due this week' },
  { id: 'high', label: 'High priority' },
];

/** The REST contract a production backend would implement. Documented, not deployed. */
export const REST_CONTRACT: { method: string; path: string; purpose: string }[] = [
  { method: 'GET', path: '/projects', purpose: 'List projects with task counts' },
  { method: 'POST', path: '/projects', purpose: 'Create a project' },
  { method: 'GET', path: '/team', purpose: 'List members with workload' },
  { method: 'GET', path: '/tasks?project=&status=&q=', purpose: 'List and filter tasks' },
  { method: 'POST', path: '/tasks', purpose: 'Create a task' },
  { method: 'PATCH', path: '/tasks/:id', purpose: 'Update fields, including status moves' },
  { method: 'DELETE', path: '/tasks/:id', purpose: 'Delete a task' },
  { method: 'POST', path: '/tasks/:id/comments', purpose: 'Add a comment' },
  { method: 'GET', path: '/activity', purpose: 'Recent activity events' },
];

const DAY = 86400000;
const isoOffset = (now: number, days: number): string =>
  new Date(now + days * DAY).toISOString().slice(0, 10);

/** The original seeded demo workspace: 4 projects, 5 members, 15 tasks. */
export function seedWorkspace(now: number = Date.now()): Workspace {
  const team: Member[] = [
    { id: 'm1', name: 'Aarav Mehta', role: 'Product lead (demo)', color: '#c92a1d' },
    { id: 'm2', name: 'Priya Nair', role: 'Designer (demo)', color: '#6c3ec9' },
    { id: 'm3', name: 'Kabir Singh', role: 'Frontend dev (demo)', color: '#2456c8' },
    { id: 'm4', name: 'Meera Joshi', role: 'Content writer (demo)', color: '#177a4c' },
    { id: 'm5', name: 'Rohan Verma', role: 'QA and support (demo)', color: '#a35b00' },
  ];
  const projects: Project[] = [
    { id: 'p1', name: 'Website relaunch', desc: 'New marketing site, demo project.', color: '#e5484d' },
    { id: 'p2', name: 'Mobile app v2', desc: 'Onboarding and offline mode, demo project.', color: '#38bdf8' },
    { id: 'p3', name: 'Client onboarding', desc: 'Templates and checklists, demo project.', color: '#34d399' },
    { id: 'p4', name: 'Internal ops', desc: 'The boring stuff that keeps the lights on.', color: '#f59e0b' },
  ];
  let n = 0;
  const C = (author: string, text: string, daysAgo: number): TaskComment =>
    ({ id: `seed-c${++n}`, author, text, ts: now - daysAgo * DAY });
  const T = (
    title: string, desc: string, projectId: string, assignee: string, status: Status,
    priority: Priority, dueOff: number, tags: string[], comments: TaskComment[] = [],
  ): Task => ({
    id: `seed-t${++n}`, title, desc, projectId, assignee, status, priority,
    due: isoOffset(now, dueOff), tags, comments, created: now - 3 * DAY,
  });
  const tasks: Task[] = [
    T('Approve homepage hero copy', 'Final pass on the headline and sub line. Keep it plain, no jargon.', 'p1', 'm1', 'review', 'High', 0, ['copy', 'launch'],
      [C('m4', 'Two options are in the doc. Option B reads better on a phone.', 1), C('m1', 'Agreed, going with B unless design objects.', 0)]),
    T('Compress hero images for mobile', 'Hero is 2.4 MB. Target under 300 KB without visible quality loss.', 'p1', 'm3', 'inprogress', 'High', 1, ['performance'],
      [C('m3', 'WebP versions ready, testing on a slow connection next.', 0)]),
    T('Fix nav overflow on small phones', 'Menu clips at 360px width. Test at 320, 360 and 412.', 'p1', 'm3', 'todo', 'High', -1, ['bug', 'mobile']),
    T('Write pricing page FAQ', 'Answer the six questions sales keeps getting, in plain words.', 'p1', 'm4', 'todo', 'Medium', 4, ['copy']),
    T('Publish launch blog post', 'Draft is ready. Needs one screenshot pass and internal links.', 'p1', 'm4', 'done', 'Medium', -3, ['copy', 'launch'],
      [C('m4', 'Published and shared with the team channel.', 3)]),
    T('Offline draft autosave', 'If the app is killed mid form, the draft must come back exactly as left.', 'p2', 'm3', 'inprogress', 'High', 2, ['feature', 'resilience'],
      [C('m1', 'This is the whole point of v2. No data loss, ever.', 2)]),
    T('Onboarding screens, second pass', 'Three screens max. Skip button always visible.', 'p2', 'm2', 'review', 'Medium', 3, ['design']),
    T('Push notification copy review', 'Short, human, no spam tone. Max two per week.', 'p2', 'm4', 'todo', 'Low', 7, ['copy']),
    T('Crash on Android 12 startup', 'Repro on the old test phone. Stack trace attached in the bug doc.', 'p2', 'm3', 'todo', 'High', 0, ['bug'],
      [C('m5', 'Reproduced twice. Happens only on cold start.', 0)]),
    T('Welcome email template', 'One email, one clear next step, reply goes to a human.', 'p3', 'm4', 'inprogress', 'Medium', 5, ['template']),
    T('Onboarding checklist v3', 'Cut from 22 steps to 12. Merge the duplicate document asks.', 'p3', 'm1', 'done', 'Medium', -2, ['process']),
    T('Demo call script for new clients', 'Fifteen minutes, show the product, end with one question.', 'p3', 'm1', 'todo', 'Medium', 6, ['sales']),
    T('Renew domain and SSL check', 'Confirm auto renew is on and the card on file is valid.', 'p4', 'm5', 'todo', 'High', 8, ['admin']),
    T('Backup restore drill', 'Restore last week backup to staging and time it. Write down the steps.', 'p4', 'm5', 'done', 'High', -5, ['admin', 'resilience'],
      [C('m5', 'Restore took 11 minutes. Runbook updated.', 5)]),
    T('Tidy shared drive folders', 'Archive anything older than a year that nobody opened.', 'p4', 'm2', 'todo', 'Low', 10, ['admin']),
  ];
  const activity: ActivityEvent[] = [
    { id: 'seed-a1', ts: now - 2 * 3600000, actor: 'm3', text: 'moved Compress hero images for mobile to In progress' },
    { id: 'seed-a2', ts: now - 5 * 3600000, actor: 'm4', text: 'commented on Approve homepage hero copy' },
    { id: 'seed-a3', ts: now - DAY, actor: 'm1', text: 'created Demo call script for new clients' },
    { id: 'seed-a4', ts: now - 2 * DAY, actor: 'm1', text: 'completed Onboarding checklist v3' },
    { id: 'seed-a5', ts: now - 3 * DAY, actor: 'm4', text: 'completed Publish launch blog post' },
  ];
  return { projects, team, tasks, activity, settings: { density: 'comfortable', showDone: true, defaultView: 'board' } };
}

export const emptyDraft = (projectId: string, assignee: string): TaskDraft => ({
  title: '', desc: '', projectId, assignee, priority: 'Medium', status: 'todo', due: '', tags: '',
});
