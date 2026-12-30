import { describe, expect, it } from 'vitest';
import {
  addDays, bestStreak, completionRate, consistency, currentStreak, dateKey, doneOn, goalProgress, heatLevel,
  monthGrid, normalizeState, toggleDay, totalCheckins, weeklyData, type Habit, type HabitState,
} from './logic';
import { HABIT_ICONS, seedState } from './data';

const TODAY = new Date(2026, 11, 30); // 30 Dec 2026, local
const habitWith = (offsets: number[], id = 'h1'): Habit => {
  const days: Record<string, 1> = {};
  for (const o of offsets) days[dateKey(addDays(TODAY, -o))] = 1;
  return { id, name: 'Test habit', icon: '🌱', reminder: '08:00', remindOn: true, days };
};

describe('date helpers', () => {
  it('dateKey pads and stays local', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dateKey(TODAY)).toBe('2026-12-30');
  });
  it('addDays crosses month and year boundaries', () => {
    expect(dateKey(addDays(TODAY, 2))).toBe('2027-01-01');
    expect(dateKey(addDays(new Date(2026, 2, 1), -1))).toBe('2026-02-28');
  });
});

describe('streaks', () => {
  it('counts back from today when today is done', () => {
    expect(currentStreak(habitWith([0, 1, 2, 4]), TODAY)).toBe(3);
  });
  it('falls back to yesterday so an unfinished morning keeps the streak', () => {
    expect(currentStreak(habitWith([1, 2, 3]), TODAY)).toBe(3);
  });
  it('a gap yesterday and today means zero', () => {
    expect(currentStreak(habitWith([2, 3, 4]), TODAY)).toBe(0);
    expect(currentStreak(habitWith([]), TODAY)).toBe(0);
  });
  it('best streak finds the longest run, unsorted input included', () => {
    expect(bestStreak(habitWith([10, 0, 9, 8, 3, 2, 1]))).toBe(4);
    expect(bestStreak(habitWith([5]))).toBe(1);
    expect(bestStreak(habitWith([]))).toBe(0);
  });
});

describe('counts and rates', () => {
  const habits = [habitWith([0, 1, 2], 'a'), habitWith([0, 2], 'b')];
  it('doneOn and totalCheckins count real check-ins', () => {
    expect(doneOn(habits, dateKey(TODAY))).toBe(2);
    expect(doneOn(habits, dateKey(addDays(TODAY, -1)))).toBe(1);
    expect(totalCheckins(habits)).toBe(5);
    expect(totalCheckins([])).toBe(0);
  });
  it('completionRate over a window, empty habits are 0 not NaN', () => {
    expect(completionRate(habits, 3, TODAY)).toBe(83); // 5 of 6
    expect(completionRate([], 30, TODAY)).toBe(0);
  });
  it('weeklyData returns 7 days ending today, flagged', () => {
    const week = weeklyData(habits, TODAY);
    expect(week).toHaveLength(7);
    expect(week[6].isToday).toBe(true);
    expect(week[6].done).toBe(2);
    expect(week[0].key).toBe('2026-12-24');
    expect(week.filter((d) => d.isToday)).toHaveLength(1);
  });
  it('consistency counts the last 30 days only', () => {
    const h = habitWith([0, 1, 29, 30, 60]);
    expect(consistency(h, 30, TODAY)).toEqual({ count: 3, pct: 10 });
  });
});

describe('calendar and goals', () => {
  it('heatLevel boundaries match the original shading', () => {
    expect(heatLevel(0, 4)).toBe(0);
    expect(heatLevel(1, 4)).toBe(1);
    expect(heatLevel(2, 4)).toBe(2);
    expect(heatLevel(3, 4)).toBe(3);
    expect(heatLevel(4, 4)).toBe(4);
    expect(heatLevel(0, 0)).toBe(0);
  });
  it('monthGrid is Monday first with the right day count', () => {
    const dec = monthGrid(2026, 11, [], TODAY); // 1 Dec 2026 is a Tuesday
    expect(dec.blanks).toBe(1);
    expect(dec.cells).toHaveLength(31);
    expect(dec.cells.find((c) => c.isToday)?.day).toBe(30);
    expect(monthGrid(2026, 1, [], TODAY).cells).toHaveLength(28);
  });
  it('goalProgress counts linked check-ins, manual otherwise', () => {
    const habits = [habitWith([0, 1, 2], 'a')];
    expect(goalProgress({ id: 'g', title: 't', target: 10, habitId: 'a', manual: 7 }, habits)).toBe(3);
    expect(goalProgress({ id: 'g', title: 't', target: 10, habitId: null, manual: 7 }, habits)).toBe(7);
    expect(goalProgress({ id: 'g', title: 't', target: 10, habitId: 'gone', manual: 2 }, habits)).toBe(2);
  });
  it('toggleDay completes, undoes, and never mutates the original', () => {
    const h = habitWith([]);
    const on = toggleDay(h, '2026-12-30');
    expect(on.days['2026-12-30']).toBe(1);
    expect(h.days['2026-12-30']).toBeUndefined();
    expect(toggleDay(on, '2026-12-30').days['2026-12-30']).toBeUndefined();
  });
});

describe('seed and normalize', () => {
  it('seed is labelled demo with 4 habits, 3 goals and today started', () => {
    const s = seedState(TODAY);
    expect(s.demo).toBe(true);
    expect(s.habits).toHaveLength(4);
    expect(s.goals).toHaveLength(3);
    expect(s.habits[0].days['2026-12-30']).toBe(1);
    for (const h of s.habits) {
      const keys = Object.keys(h.days).sort();
      expect(keys[0] >= '2026-11-18').toBe(true); // within 42 days
      expect(keys[keys.length - 1] <= '2026-12-30').toBe(true);
    }
    expect(s.goals[2]).toMatchObject({ habitId: null, manual: 1 });
  });
  it('eight icons in the picker', () => {
    expect(HABIT_ICONS).toHaveLength(8);
  });
  it('normalizeState coerces numeric ids from the plain HTML version', () => {
    const legacy = {
      demo: true,
      habits: [{ id: 1, name: 'Old', icon: '🌱', reminder: '08:00', remindOn: true, days: {} }],
      goals: [{ id: 101, title: 'Old goal', target: 5, habitId: 1, manual: 0 }],
    } as unknown as HabitState;
    const fixed = normalizeState(legacy);
    expect(fixed.habits[0].id).toBe('1');
    expect(fixed.goals[0]).toMatchObject({ id: '101', habitId: '1' });
    const clean = seedState(TODAY);
    expect(normalizeState(clean)).toBe(clean);
  });
});
