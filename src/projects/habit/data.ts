import { addDays, dateKey, type Habit, type HabitState } from './logic';

/** Seeded demo data for Streak Garden. Labelled demo on screen, first run only. */

export const HABIT_ICONS: { icon: string; label: string }[] = [
  { icon: '🌱', label: 'Grow' },
  { icon: '📚', label: 'Read' },
  { icon: '🏃', label: 'Move' },
  { icon: '🧘', label: 'Calm' },
  { icon: '💻', label: 'Build' },
  { icon: '🗣️', label: 'Language' },
  { icon: '💧', label: 'Water' },
  { icon: '🎸', label: 'Music' },
];

export const EMPTY_STATE: HabitState = { demo: false, habits: [], goals: [] };

/**
 * Four habits with 42 days of deterministic patterned history and three goals,
 * so the charts, heatmap and streaks have real data to draw. Today the first
 * habit is already done in the demo.
 */
export function seedState(today: Date = new Date()): HabitState {
  const habits: Habit[] = [
    { id: '1', name: 'Japanese practice', icon: '🗣️', reminder: '07:30', remindOn: true, days: {} },
    { id: '2', name: 'Walk 20 minutes', icon: '🏃', reminder: '18:00', remindOn: true, days: {} },
    { id: '3', name: 'Read 10 pages', icon: '📚', reminder: '21:30', remindOn: false, days: {} },
    { id: '4', name: 'Build one project thing', icon: '💻', reminder: '20:00', remindOn: true, days: {} },
  ];
  const patterns = [
    (i: number) => i % 7 !== 3,
    (i: number) => i % 3 !== 2,
    (i: number) => i % 5 !== 4 && i % 2 === 0,
    (i: number) => i % 4 !== 1,
  ];
  habits.forEach((h, hi) => {
    for (let i = 42; i >= 1; i--) {
      if (patterns[hi](i)) h.days[dateKey(addDays(today, -i))] = 1;
    }
  });
  habits[0].days[dateKey(today)] = 1;
  return {
    demo: true,
    habits,
    goals: [
      { id: '101', title: '30 Japanese sessions', target: 30, habitId: '1', manual: 0 },
      { id: '102', title: '20 walks this season', target: 20, habitId: '2', manual: 0 },
      { id: '103', title: 'Finish 3 books (manual count)', target: 3, habitId: null, manual: 1 },
    ],
  };
}
