'use client';
import { motion } from 'framer-motion';
import { Badge, Button, Card } from '@/components/shared/ui';
import { bestStreak, currentStreak, goalProgress, type Goal, type Habit } from './logic';

export type HabitScreen = 'today' | 'stats' | 'calendar' | 'goals' | 'settings';

export const SCREENS: { id: HabitScreen; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '◉' },
  { id: 'stats', label: 'Stats', icon: '▥' },
  { id: 'calendar', label: 'Calendar', icon: '▦' },
  { id: 'goals', label: 'Goals', icon: '◎' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
];

/** Animated SVG progress ring for today's completion. */
export function ProgressRing({ pct, done, total }: { pct: number; done: number; total: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[124px] w-[124px] shrink-0" role="img" aria-label={`Daily progress ring, ${pct} percent, ${done} of ${total} done`}>
      <svg width="124" height="124" viewBox="0 0 124 124" aria-hidden="true">
        <circle cx="62" cy="62" r={r} fill="none" stroke="#26263a" strokeWidth="11" />
        <motion.circle
          cx="62" cy="62" r={r} fill="none" stroke="#34d399" strokeWidth="11" strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - pct / 100) }}
          transition={{ type: 'spring', stiffness: 90, damping: 18 }}
          transform="rotate(-90 62 62)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <b className="text-2xl font-extrabold tabular-nums">{pct}%</b>
        <span className="text-xs text-zinc-400">{done} of {total} done</span>
      </div>
    </div>
  );
}

export function HabitRow({ habit, doneToday, onToggle, onEdit, onRemove }: {
  habit: Habit;
  doneToday: boolean;
  onToggle: (h: Habit) => void;
  onEdit: (h: Habit) => void;
  onRemove: (h: Habit) => void;
}) {
  const streak = currentStreak(habit);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24 }}
      className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ${doneToday ? 'bg-emerald-950/50 ring-emerald-800' : 'bg-[#12121c] ring-[#26263a]'}`}
    >
      <motion.button
        type="button"
        whileTap={{ scale: 0.88 }}
        onClick={() => onToggle(habit)}
        aria-pressed={doneToday}
        aria-label={`Mark ${habit.name} ${doneToday ? 'not done' : 'done'}`}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl ring-2 transition ${doneToday ? 'bg-emerald-400 text-zinc-950 ring-emerald-300' : 'bg-zinc-800 ring-zinc-600 hover:ring-emerald-400'}`}
      >
        {doneToday ? '✓' : habit.icon}
      </motion.button>
      <div className="min-w-0 flex-1">
        <p className={`truncate font-bold ${doneToday ? 'text-emerald-200 line-through decoration-emerald-500/60' : ''}`}>{habit.name}</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          <span className="font-semibold text-emerald-300">{streak} day streak</span>
          {' · best '}{bestStreak(habit)}
          {habit.remindOn && habit.reminder ? ' · reminder ' + habit.reminder : ''}
        </p>
      </div>
      <button type="button" onClick={() => onEdit(habit)} aria-label={'Edit ' + habit.name}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-zinc-300 ring-1 ring-zinc-700 hover:bg-zinc-800">✎</button>
      <button type="button" onClick={() => onRemove(habit)} aria-label={'Remove ' + habit.name}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-red-300 ring-1 ring-zinc-700 hover:bg-red-950">✕</button>
    </motion.li>
  );
}

export function ConsistencyBar({ habit, count, pct }: { habit: Habit; count: number; pct: number }) {
  return (
    <div className="py-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate">{habit.icon} {habit.name}</span>
        <b className="shrink-0 tabular-nums">{count}/30 · {pct}%</b>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={habit.name + ' consistency, last 30 days'}>
        <motion.div className="h-full rounded-full bg-emerald-400" initial={{ width: 0 }} animate={{ width: pct + '%' }} transition={{ duration: 0.6 }} />
      </div>
    </div>
  );
}

export function GoalCard({ goal, habits, onPlus, onMinus, onRemove }: {
  goal: Goal;
  habits: Habit[];
  onPlus: (g: Goal) => void;
  onMinus: (g: Goal) => void;
  onRemove: (g: Goal) => void;
}) {
  const cur = goalProgress(goal, habits);
  const pct = goal.target ? Math.min(100, Math.round((cur / goal.target) * 100)) : 0;
  const linked = goal.habitId ? habits.find((h) => h.id === goal.habitId) : undefined;
  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold">{goal.title}</h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              {linked ? 'Counts ' + linked.name + ' check-ins' : 'Manual count'}
              {pct >= 100 ? <Badge tone="green">Goal reached</Badge> : null}
            </p>
          </div>
          <b className="shrink-0 tabular-nums">{cur} / {goal.target}</b>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={goal.title + ' progress'}>
          <motion.div className="h-full rounded-full bg-amber-400" initial={{ width: 0 }} animate={{ width: pct + '%' }} transition={{ duration: 0.6 }} />
        </div>
        <p className="mt-1.5 text-xs text-zinc-400">{pct}% there{pct < 100 ? ', ' + (goal.target - cur) + ' to go' : ''}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!linked && (
            <>
              <Button variant="ghost" onClick={() => onMinus(goal)} aria-label={'Minus 1 from ' + goal.title}>Minus 1</Button>
              <Button variant="ghost" onClick={() => onPlus(goal)} aria-label={'Plus 1 to ' + goal.title}>Plus 1</Button>
            </>
          )}
          <Button variant="danger" onClick={() => onRemove(goal)} aria-label={'Remove goal ' + goal.title}>Remove goal</Button>
        </div>
      </Card>
    </motion.div>
  );
}

export const HEAT_CLS = [
  'bg-zinc-800 text-zinc-400',
  'bg-emerald-950 text-emerald-200',
  'bg-emerald-800 text-emerald-50',
  'bg-emerald-600 text-white',
  'bg-emerald-400 text-zinc-950 font-bold',
];

export function BottomNav({ screen, onChange }: { screen: HabitScreen; onChange: (s: HabitScreen) => void }) {
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-[#26263a] bg-[#0d0d16]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="grid grid-cols-5">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onChange(s.id)}
            aria-current={screen === s.id ? 'page' : undefined}
            aria-label={s.label}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[11px] transition ${screen === s.id ? 'font-bold text-emerald-300' : 'text-zinc-400 hover:text-zinc-100'}`}
          >
            {screen === s.id && <motion.span layoutId="habit-nav-pill" className="absolute inset-x-3 top-1 h-1 rounded-full bg-emerald-400" />}
            <span className="text-lg leading-none" aria-hidden="true">{s.icon}</span>
            {s.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
