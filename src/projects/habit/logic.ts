/**
 * Streak Garden logic: dates, streaks, rates, calendar and goals.
 * Pure functions only. Dates are local calendar days, keyed as YYYY-MM-DD.
 */

export interface Habit {
  id: string;
  name: string;
  icon: string;
  reminder: string;
  remindOn: boolean;
  days: Record<string, 1>;
}

export interface Goal {
  id: string;
  title: string;
  target: number;
  habitId: string | null;
  manual: number;
}

export interface HabitState {
  demo: boolean;
  habits: Habit[];
  goals: Goal[];
}

const pad = (n: number) => (n < 10 ? '0' : '') + n;

/** Local date key. Deliberately not toISOString, which is UTC and shifts the day. */
export function dateKey(d: Date): string {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function parseKey(key: string): Date {
  return new Date(key + 'T12:00:00');
}

/**
 * Current streak counts back from today, or from yesterday if today is not
 * done yet, so an unfinished morning does not break it.
 */
export function currentStreak(habit: Habit, today: Date = new Date()): number {
  let n = 0;
  let d = new Date(today);
  if (!habit.days[dateKey(d)]) d = addDays(d, -1);
  while (habit.days[dateKey(d)]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function bestStreak(habit: Habit): number {
  const keys = Object.keys(habit.days).filter((k) => habit.days[k]).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of keys) {
    if (prev) {
      const diff = Math.round((parseKey(k).getTime() - parseKey(prev).getTime()) / 86400000);
      run = diff === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = k;
  }
  return best;
}

export function doneOn(habits: Habit[], key: string): number {
  return habits.filter((h) => h.days[key]).length;
}

export function checkinsOf(habit: Habit): number {
  return Object.keys(habit.days).filter((k) => habit.days[k]).length;
}

export function totalCheckins(habits: Habit[]): number {
  return habits.reduce((s, h) => s + checkinsOf(h), 0);
}

/** Completion percent over the last `days` days including today. */
export function completionRate(habits: Habit[], days: number, today: Date = new Date()): number {
  if (!habits.length || days <= 0) return 0;
  let done = 0;
  for (let i = 0; i < days; i++) done += doneOn(habits, dateKey(addDays(today, -i)));
  return Math.round((done / (habits.length * days)) * 100);
}

export interface WeekDay {
  key: string;
  label: string;
  fullLabel: string;
  done: number;
  isToday: boolean;
}

/** Last 7 days ending today, oldest first, ready for the bar chart. */
export function weeklyData(habits: Habit[], today: Date = new Date()): WeekDay[] {
  const out: WeekDay[] = [];
  for (let d = 6; d >= 0; d--) {
    const date = addDays(today, -d);
    const key = dateKey(date);
    out.push({
      key,
      label: date.toLocaleDateString('en-IN', { weekday: 'narrow' }) + ' ' + date.getDate(),
      fullLabel: date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }),
      done: doneOn(habits, key),
      isToday: d === 0,
    });
  }
  return out;
}

export function consistency(habit: Habit, days = 30, today: Date = new Date()): { count: number; pct: number } {
  let count = 0;
  for (let i = 0; i < days; i++) {
    if (habit.days[dateKey(addDays(today, -i))]) count++;
  }
  return { count, pct: days ? Math.round((count / days) * 100) : 0 };
}

/** Heatmap level 0 to 4 from the share of habits done that day. */
export function heatLevel(done: number, total: number): number {
  if (done === 0 || total === 0) return 0;
  const share = done / total;
  return share <= 0.34 ? 1 : share <= 0.67 ? 2 : share < 1 ? 3 : 4;
}

export interface CalendarCell {
  key: string;
  day: number;
  done: number;
  level: number;
  isToday: boolean;
}

/** Monday-first month grid. Leading blanks are returned as a count. */
export function monthGrid(year: number, month: number, habits: Habit[], today: Date = new Date()): { blanks: number; cells: CalendarCell[] } {
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7;
  const dim = new Date(year, month + 1, 0).getDate();
  const todayK = dateKey(today);
  const cells: CalendarCell[] = [];
  for (let day = 1; day <= dim; day++) {
    const key = dateKey(new Date(year, month, day));
    const done = doneOn(habits, key);
    cells.push({ key, day, done, level: heatLevel(done, habits.length), isToday: key === todayK });
  }
  return { blanks, cells };
}

export function goalProgress(goal: Goal, habits: Habit[]): number {
  if (goal.habitId) {
    const habit = habits.find((h) => h.id === goal.habitId);
    if (habit) return checkinsOf(habit);
  }
  return goal.manual || 0;
}

/** Toggle one day on a copy of the habit. Tap again undoes it. */
export function toggleDay(habit: Habit, key: string): Habit {
  const days = { ...habit.days };
  if (days[key]) delete days[key];
  else days[key] = 1;
  return { ...habit, days };
}

/**
 * Coerce stored data from the plain HTML version (numeric ids) into the
 * current shape. Returns the same reference when nothing needs changing.
 */
export function normalizeState(state: HabitState): HabitState {
  const needsFix =
    state.habits.some((h) => typeof h.id !== 'string') ||
    state.goals.some((g) => typeof g.id !== 'string' || (g.habitId !== null && typeof g.habitId !== 'string'));
  if (!needsFix) return state;
  return {
    demo: !!state.demo,
    habits: state.habits.map((h) => ({ ...h, id: String(h.id), days: h.days || {} })),
    goals: state.goals.map((g) => ({
      ...g,
      id: String(g.id),
      habitId: g.habitId === null || g.habitId === undefined ? null : String(g.habitId),
      manual: g.manual || 0,
    })),
  };
}
