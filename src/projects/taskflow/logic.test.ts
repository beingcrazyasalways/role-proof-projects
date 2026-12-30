import { describe, expect, it } from 'vitest';
import { seedWorkspace } from './data';
import {
  calendarCells, computeStats, dueInfo, filterTasks, navCounts,
  parseWorkspace, projectStats, summaryText, timeAgo,
} from './logic';

const TODAY = '2026-12-30';
const ws = seedWorkspace(Date.parse(`${TODAY}T12:00:00Z`));
const base = {
  query: '', projectId: 'all', status: 'all', priority: 'all',
  assignee: 'all', quick: 'all' as const, sort: 'due' as const, showDone: true,
};

describe('seed workspace', () => {
  it('has 4 demo projects, 5 demo members and 15 seeded tasks', () => {
    expect(ws.projects).toHaveLength(4);
    expect(ws.team).toHaveLength(5);
    expect(ws.tasks).toHaveLength(15);
    expect(ws.team.every((m) => m.role.includes('(demo)'))).toBe(true);
  });
  it('uses no em dash anywhere in the seed copy', () => {
    expect(JSON.stringify(ws)).not.toContain('\u2014');
  });
});

describe('computeStats', () => {
  it('counts total, done, overdue, high open and due in 7 days', () => {
    const s = computeStats(ws.tasks, TODAY);
    expect(s.total).toBe(15);
    expect(s.done).toBe(3);
    expect(s.open).toBe(12);
    expect(s.overdue).toBe(1);
    expect(s.highOpen).toBe(6);
    expect(s.dueWeek).toBe(9);
    expect(s.pct).toBe(20);
  });
  it('handles an empty workspace without dividing by zero', () => {
    expect(computeStats([], TODAY).pct).toBe(0);
  });
});

describe('filterTasks', () => {
  it('searches title, tags, project and person', () => {
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, query: 'hero' }, TODAY)).toHaveLength(2);
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, query: 'resilience' }, TODAY)).toHaveLength(2);
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, query: 'kabir' }, TODAY)).toHaveLength(4);
  });
  it('applies quick chips', () => {
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, quick: 'overdue' }, TODAY)).toHaveLength(1);
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, quick: 'today' }, TODAY)).toHaveLength(2);
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, quick: 'high' }, TODAY)).toHaveLength(7);
    expect(filterTasks(ws.tasks, ws.projects, ws.team, { ...base, quick: 'mine' }, TODAY)).toHaveLength(3);
  });
  it('hides done tasks when showDone is off and sorts by priority', () => {
    const rows = filterTasks(ws.tasks, ws.projects, ws.team, { ...base, showDone: false, sort: 'priority' }, TODAY);
    expect(rows).toHaveLength(12);
    expect(rows[0]?.priority).toBe('High');
  });
});

describe('helpers', () => {
  it('labels due dates in plain words', () => {
    expect(dueInfo('2026-12-29', TODAY).label).toBe('Overdue by 1 day');
    expect(dueInfo(TODAY, TODAY).label).toBe('Due today');
    expect(dueInfo('', TODAY).label).toBe('No due date');
  });
  it('formats relative time', () => {
    expect(timeAgo(1000, 31000)).toBe('just now');
    expect(timeAgo(0, 30 * 60000)).toBe('30 min ago');
    expect(timeAgo(0, 2 * 3600000)).toBe('2 hours ago');
  });
  it('builds a Monday-first calendar grid', () => {
    const cells = calendarCells(2026, 11);
    expect(cells.length % 7).toBe(0);
    expect(cells).toContain('2026-12-30');
    expect(cells.filter(Boolean)).toHaveLength(31);
  });
  it('computes project stats and nav counts live', () => {
    expect(projectStats(ws.tasks, 'p1', TODAY)).toMatchObject({ total: 5, done: 1, overdue: 1 });
    expect(navCounts(ws, TODAY)).toMatchObject({ board: 12, list: 15, projects: 4, team: 5 });
  });
  it('writes an honest plain text summary', () => {
    const text = summaryText(ws, TODAY);
    expect(text).toContain('demo data');
    expect(text).not.toContain('\u2014');
  });
});

describe('parseWorkspace', () => {
  it('accepts a real export and rejects junk', () => {
    expect(parseWorkspace(JSON.parse(JSON.stringify(ws)))?.tasks).toHaveLength(15);
    expect(parseWorkspace({ hello: 'world' })).toBeNull();
    expect(parseWorkspace(null)).toBeNull();
    expect(parseWorkspace({ projects: [], team: [], tasks: [{ id: 1 }] })).toBeNull();
  });
});
