'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, DemoBadge, EmptyState, Field, Modal, PageShell, StatCard, inputCls } from '@/components/shared/ui';
import { download, uid, useLocalStorage } from '@/lib/hooks';
import { EMPTY_STATE, HABIT_ICONS, seedState } from './data';
import {
  bestStreak, completionRate, consistency, currentStreak, dateKey, doneOn, monthGrid, normalizeState, parseKey,
  toggleDay, totalCheckins, weeklyData, type Goal, type Habit, type HabitState,
} from './logic';
import { BottomNav, ConsistencyBar, GoalCard, HEAT_CLS, HabitRow, ProgressRing, SCREENS, type HabitScreen } from './components';

type Confirm =
  | { kind: 'removeHabit'; habit: Habit }
  | { kind: 'reseed' }
  | { kind: 'clear' }
  | null;

const SUBS: Record<HabitScreen, string> = {
  today: '',
  stats: 'Your last 7 and 30 days, from real check-ins.',
  calendar: 'Every day you showed up, shaded.',
  goals: 'Targets that count real check-ins.',
  settings: 'Reminders, backup and honest limits.',
};

export default function HabitApp() {
  const initialSeed = useMemo(() => seedState(), []);
  const [state, setState] = useLocalStorage<HabitState>('streak-garden-v2', initialSeed);
  const [screen, setScreen] = useState<HabitScreen>('today');
  const [toast, setToast] = useState('');
  const [confirm, setConfirm] = useState<Confirm>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [habitName, setHabitName] = useState('');
  const [habitIcon, setHabitIcon] = useState(HABIT_ICONS[0].icon);
  const [habitTime, setHabitTime] = useState('08:00');
  const formRef = useRef<HTMLDivElement>(null);

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState(30);
  const [goalHabitId, setGoalHabitId] = useState('');

  const today = useMemo(() => new Date(), []);
  const todayK = dateKey(today);
  const [calCursor, setCalCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedDay, setSelectedDay] = useState(todayK);
  const [notifyState, setNotifyState] = useState('Checking browser permission.');

  // Coerce any stored plain-HTML data (numeric ids) into the current shape.
  useEffect(() => {
    const normalized = normalizeState(state);
    if (normalized !== state) setState(normalized);
  }, [state, setState]);

  useEffect(() => {
    setNotifyState('Notification' in window
      ? 'Browser permission right now: ' + Notification.permission + '.'
      : 'This browser does not expose the Notification API.');
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  };

  const { habits, goals } = state;
  const doneToday = doneOn(habits, todayK);
  const pct = habits.length ? Math.round((doneToday / habits.length) * 100) : 0;
  const heroLine = habits.length === 0 ? 'Plant your first habit.'
    : pct === 100 ? 'Full garden today. Nice.'
    : pct >= 50 ? 'Halfway there. Keep going.' : 'Small steps, daily.';
  const bestCurrent = habits.reduce((m, h) => Math.max(m, currentStreak(h, today)), 0);
  const weekCheckins = weeklyData(habits, today).reduce((s, d) => s + d.done, 0);
  const bestEver = habits.reduce((m, h) => Math.max(m, bestStreak(h)), 0);
  const grid = monthGrid(calCursor.year, calCursor.month, habits, today);
  const selectedDone = habits.filter((h) => h.days[selectedDay]);

  const resetHabitForm = () => {
    setEditingId(null);
    setHabitName('');
    setHabitIcon(HABIT_ICONS[0].icon);
    setHabitTime('08:00');
  };

  const toggleHabit = (habit: Habit) => {
    const wasDone = !!habit.days[todayK];
    setState((prev) => ({ ...prev, habits: prev.habits.map((h) => (h.id === habit.id ? toggleDay(h, todayK) : h)) }));
    if (!wasDone) showToast(habit.name + ' done. Streak ' + currentStreak(toggleDay(habit, todayK), today) + '.');
    else showToast(habit.name + ' unchecked for today.');
  };

  const startEdit = (habit: Habit) => {
    setEditingId(habit.id);
    setHabitName(habit.name);
    setHabitIcon(habit.icon);
    setHabitTime(habit.reminder || '08:00');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const submitHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = habitName.trim();
    if (!name) return;
    if (editingId) {
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === editingId ? { ...h, name, icon: habitIcon, reminder: habitTime } : h)),
      }));
      showToast('Habit updated.');
    } else {
      const habit: Habit = { id: uid(), name, icon: habitIcon, reminder: habitTime, remindOn: true, days: {} };
      setState((prev) => ({ ...prev, habits: [...prev.habits, habit] }));
      showToast('Habit added. Tap it when done.');
    }
    resetHabitForm();
  };

  const submitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const title = goalTitle.trim();
    if (!title) return;
    const goal: Goal = {
      id: uid(), title, target: Math.max(1, goalTarget || 1),
      habitId: goalHabitId || null, manual: 0,
    };
    setState((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
    setGoalTitle('');
    setGoalTarget(30);
    setGoalHabitId('');
    showToast('Goal added.');
  };

  const moveMonth = (delta: number) => {
    setCalCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const askNotification = async () => {
    if (!('Notification' in window)) {
      showToast('Notifications are not supported in this browser.');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotifyState('Browser permission right now: ' + permission + '.');
    showToast(permission === 'granted'
      ? 'Permission granted. A real PWA could now schedule reminders.'
      : 'Permission not granted. Reminder times stay saved here.');
  };

  const screenTitle = SCREENS.find((s) => s.id === screen)?.label ?? 'Today';
  const screenSub = screen === 'today'
    ? today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
    : SUBS[screen];

  return (
    <PageShell>
      <div className="mx-auto w-full max-w-md pb-28">
        <header className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">Streak Garden</p>
            <h1 className="mt-1 text-3xl font-extrabold">{screenTitle}</h1>
            <p className="mt-1 text-sm text-zinc-400">{screenSub}</p>
            <Link href="/" className="mt-2 inline-flex min-h-11 items-center text-sm text-zinc-300 underline decoration-zinc-600 underline-offset-4 hover:text-white">
              All seven projects
            </Link>
          </div>
          {state.demo ? <DemoBadge /> : null}
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="grid gap-4"
          >
            {screen === 'today' && (
              <>
                <Card>
                  <div className="flex items-center gap-4">
                    <ProgressRing pct={pct} done={doneToday} total={habits.length} />
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold">{heroLine}</h2>
                      <p className="mt-1 text-sm leading-relaxed text-zinc-400">Tap a circle to complete a habit for today. Tap again to undo.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge tone="green">Best current streak {bestCurrent} {bestCurrent === 1 ? 'day' : 'days'}</Badge>
                        <Badge>This week {weekCheckins} check-ins</Badge>
                      </div>
                    </div>
                  </div>
                </Card>

                {habits.length === 0 ? (
                  <EmptyState title="🌱 No habits yet" hint="Add your first one below and tap it done today." />
                ) : (
                  <ul className="grid gap-3" aria-label="Today habits">
                    <AnimatePresence>
                      {habits.map((h) => (
                        <HabitRow
                          key={h.id}
                          habit={h}
                          doneToday={!!h.days[todayK]}
                          onToggle={toggleHabit}
                          onEdit={startEdit}
                          onRemove={(habit) => setConfirm({ kind: 'removeHabit', habit })}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                )}

                <div ref={formRef}>
                  <Card>
                    <h2 className="mb-4 text-lg font-bold">{editingId ? 'Edit habit' : 'Add a habit'}</h2>
                    <form className="grid gap-4" onSubmit={submitHabit}>
                      <Field label="Habit name">
                        <input className={inputCls} placeholder="For example Read 10 pages" required maxLength={60}
                          value={habitName} onChange={(e) => setHabitName(e.target.value)} aria-label="Habit name" />
                      </Field>
                      <div>
                        <span className="mb-1.5 block text-sm font-medium text-zinc-300" id="icon-picker-label">Icon</span>
                        <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby="icon-picker-label">
                          {HABIT_ICONS.map(({ icon, label }) => (
                            <button key={label} type="button" aria-pressed={habitIcon === icon} aria-label={'Icon ' + label}
                              onClick={() => setHabitIcon(icon)}
                              className={`flex min-h-11 flex-col items-center justify-center rounded-xl px-1 py-1.5 text-lg ring-1 transition ${habitIcon === icon ? 'bg-emerald-400 text-zinc-950 ring-emerald-300' : 'bg-zinc-900 ring-zinc-700 hover:bg-zinc-800'}`}>
                              {icon}
                              <span className="text-[10px] font-medium">{label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      <Field label="Reminder time">
                        <input type="time" className={inputCls} value={habitTime} onChange={(e) => setHabitTime(e.target.value)} aria-label="Reminder time" />
                      </Field>
                      <Button variant="primary" type="submit" className="w-full">{editingId ? 'Save changes' : 'Add habit'}</Button>
                      {editingId && <Button variant="ghost" className="w-full" onClick={resetHabitForm}>Cancel edit</Button>}
                    </form>
                  </Card>
                </div>
                <p className="text-sm leading-relaxed text-zinc-500">
                  Everything saves in localStorage on this device. Refresh, close the tab, come back tomorrow. The streak logic still knows yesterday.
                </p>
              </>
            )}

            {screen === 'stats' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <StatCard label="Total check-ins" value={totalCheckins(habits)} />
                  <StatCard label="Best streak ever" value={bestEver} sub="days" />
                  <StatCard label="Completion, last 30 days" value={completionRate(habits, 30, today) + '%'} />
                  <StatCard label="Active habits" value={habits.length} />
                </div>
                <Card>
                  <h2 className="font-bold">Last 7 days</h2>
                  <p className="mt-1 text-sm text-zinc-400">Habits completed each day. Today is highlighted in amber.</p>
                  <div className="mt-3 h-48" role="img" aria-label={'Weekly bar chart. ' + weeklyData(habits, today).map((d) => d.fullLabel + ': ' + d.done + ' done').join('. ')}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyData(habits, today)} margin={{ top: 8, right: 4, bottom: 0, left: -22 }}>
                        <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={{ stroke: '#3f3f46' }} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                          contentStyle={{ background: '#151522', border: '1px solid #3f3f46', borderRadius: 12, color: '#f4f4f8' }}
                        />
                        <Bar dataKey="done" name="Habits done" radius={[6, 6, 0, 0]}>
                          {weeklyData(habits, today).map((d) => (
                            <Cell key={d.key} fill={d.isToday ? '#fbbf24' : '#34d399'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Card>
                  <h2 className="mb-2 font-bold">Consistency, last 30 days</h2>
                  {habits.length === 0 ? (
                    <EmptyState title="📊 No habits yet, so no stats" hint="Add one on the Today screen." />
                  ) : (
                    <div className="divide-y divide-zinc-800">
                      {habits.map((h) => {
                        const c = consistency(h, 30, today);
                        return <ConsistencyBar key={h.id} habit={h} count={c.count} pct={c.pct} />;
                      })}
                    </div>
                  )}
                </Card>
              </>
            )}

            {screen === 'calendar' && (
              <>
                <Card>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-xl ring-1 ring-zinc-700 hover:bg-zinc-800">‹</button>
                    <h2 className="font-bold">
                      {new Date(calCursor.year, calCursor.month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                    </h2>
                    <button type="button" onClick={() => moveMonth(1)} aria-label="Next month"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-xl ring-1 ring-zinc-700 hover:bg-zinc-800">›</button>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Month calendar heatmap">
                    {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                      <div key={d} className="py-1 text-center text-[11px] font-semibold text-zinc-500">{d}</div>
                    ))}
                    {Array.from({ length: grid.blanks }, (_, i) => <div key={'blank-' + i} aria-hidden="true" />)}
                    {grid.cells.map((cell) => (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => setSelectedDay(cell.key)}
                        aria-pressed={selectedDay === cell.key}
                        aria-label={`${cell.key}, ${cell.done} of ${habits.length} done${cell.isToday ? ', today' : ''}`}
                        className={`flex min-h-11 items-center justify-center rounded-lg text-sm transition ${HEAT_CLS[cell.level]} ${cell.isToday ? 'ring-2 ring-amber-400' : ''} ${selectedDay === cell.key ? 'outline outline-2 outline-white' : ''}`}
                      >
                        {cell.day}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-zinc-400" aria-label="Heatmap legend, less to more">
                    Less
                    {HEAT_CLS.map((cls, i) => <span key={i} className={`h-3.5 w-3.5 rounded ${cls}`} aria-hidden="true" />)}
                    More
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    Darker means a bigger share of your habits were done that day. Tap any day to see the detail.
                  </p>
                </Card>
                <Card>
                  <h2 className="font-bold">
                    {parseKey(selectedDay).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </h2>
                  {habits.length === 0 ? (
                    <p className="mt-1 text-sm text-zinc-400">No habits exist yet.</p>
                  ) : selectedDone.length ? (
                    <p className="mt-1 text-sm leading-relaxed text-zinc-300">
                      {selectedDone.length} of {habits.length} done: {selectedDone.map((h) => h.icon + ' ' + h.name).join(', ')}.
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-zinc-400">Nothing checked in this day.</p>
                  )}
                </Card>
              </>
            )}

            {screen === 'goals' && (
              <>
                {goals.length === 0 ? (
                  <EmptyState title="◎ No goals yet" hint="Set a target below, linked to a habit or counted by hand." />
                ) : (
                  <div className="grid gap-4">
                    <AnimatePresence>
                      {goals.map((g) => (
                        <GoalCard
                          key={g.id}
                          goal={g}
                          habits={habits}
                          onPlus={(goal) => setState((prev) => ({ ...prev, goals: prev.goals.map((x) => (x.id === goal.id ? { ...x, manual: (x.manual || 0) + 1 } : x)) }))}
                          onMinus={(goal) => setState((prev) => ({ ...prev, goals: prev.goals.map((x) => (x.id === goal.id ? { ...x, manual: Math.max(0, (x.manual || 0) - 1) } : x)) }))}
                          onRemove={(goal) => {
                            setState((prev) => ({ ...prev, goals: prev.goals.filter((x) => x.id !== goal.id) }));
                            showToast('Goal removed.');
                          }}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
                <Card>
                  <h2 className="mb-4 text-lg font-bold">Add a goal</h2>
                  <form className="grid gap-4" onSubmit={submitGoal}>
                    <Field label="Goal">
                      <input className={inputCls} placeholder="For example 30 Japanese sessions" required maxLength={70}
                        value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} aria-label="Goal title" />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Target count">
                        <input type="number" min={1} max={10000} required className={inputCls}
                          value={goalTarget} onChange={(e) => setGoalTarget(Number(e.target.value))} aria-label="Target count" />
                      </Field>
                      <Field label="Count from">
                        <select className={inputCls} value={goalHabitId} onChange={(e) => setGoalHabitId(e.target.value)} aria-label="Count from">
                          <option value="">Manual count</option>
                          {habits.map((h) => <option key={h.id} value={h.id}>{h.icon} {h.name} check-ins</option>)}
                        </select>
                      </Field>
                    </div>
                    <Button variant="primary" type="submit" className="w-full">Add goal</Button>
                    <p className="text-sm leading-relaxed text-zinc-400">
                      Linked goals count real check-ins from that habit. Manual goals move with the plus and minus buttons.
                    </p>
                  </form>
                </Card>
              </>
            )}

            {screen === 'settings' && (
              <>
                <Card>
                  <h2 className="mb-3 text-lg font-bold">Reminders</h2>
                  {habits.length === 0 ? (
                    <EmptyState title="No reminders to set" hint="No habits yet, so no reminders to set. Add a habit on the Today screen." />
                  ) : (
                    <ul className="divide-y divide-zinc-800" aria-label="Habit reminders">
                      {habits.map((h) => (
                        <li key={h.id} className="flex flex-wrap items-center gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{h.icon} {h.name}</p>
                            <p className="text-xs text-zinc-400">{h.remindOn ? 'Reminder on' : 'Reminder off'}</p>
                          </div>
                          <input
                            type="time"
                            className={`${inputCls} w-auto`}
                            value={h.reminder || '08:00'}
                            aria-label={'Reminder time for ' + h.name}
                            onChange={(e) => {
                              setState((prev) => ({ ...prev, habits: prev.habits.map((x) => (x.id === h.id ? { ...x, reminder: e.target.value } : x)) }));
                              showToast('Reminder time saved for ' + h.name + '.');
                            }}
                          />
                          <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              className="h-5 w-5 accent-emerald-400"
                              checked={h.remindOn}
                              aria-label={'Toggle reminder for ' + h.name}
                              onChange={(e) => setState((prev) => ({ ...prev, habits: prev.habits.map((x) => (x.id === h.id ? { ...x, remindOn: e.target.checked } : x)) }))}
                            />
                            On
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 rounded-xl bg-amber-950/60 p-4 ring-1 ring-amber-700" role="note" aria-label="Honest note about reminders">
                    <p className="text-sm leading-relaxed text-amber-100">
                      Honest note: this static demo stores reminder times, but it cannot buzz your phone on its own.
                      Real notifications need browser notification permission plus a service worker (a proper PWA setup),
                      and on iPhone the app usually must be added to the home screen first. The button below only asks
                      this browser for permission. Nothing is scheduled or sent anywhere.
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button variant="ghost" onClick={() => void askNotification()}>Ask notification permission</Button>
                    <span className="text-sm text-zinc-400" aria-live="polite">{notifyState}</span>
                  </div>
                </Card>

                <Card>
                  <h2 className="mb-2 text-lg font-bold">Your data</h2>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    Data lives only in this browser, in localStorage. Export a JSON backup any time. Clearing browser site data deletes it.
                  </p>
                  <div className="mt-4 grid gap-2">
                    <Button variant="primary" className="w-full" onClick={() => {
                      download('streak-garden-export.json', JSON.stringify({ exportedAt: new Date().toISOString(), app: 'Streak Garden demo', data: state }, null, 2), 'application/json');
                      showToast('Export downloaded.');
                    }}>Export data as JSON</Button>
                    <Button variant="ghost" className="w-full" onClick={() => setConfirm({ kind: 'reseed' })}>Restore demo data</Button>
                    <Button variant="danger" className="w-full" onClick={() => setConfirm({ kind: 'clear' })}>Delete everything</Button>
                  </div>
                </Card>

                <Card>
                  <h2 className="mb-2 text-lg font-bold">About this demo</h2>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    Streak Garden is a phone-first web app demo. Seeded habits, history and goals are labelled demo data so the
                    charts and calendar have something real to draw. A production PWA adds a web app manifest and a service
                    worker for home-screen install, offline caching and scheduled notifications. There is no account, no
                    server and no tracking.
                  </p>
                </Card>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <BottomNav screen={screen} onChange={(s) => { setScreen(s); window.scrollTo({ top: 0 }); }} />

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            role="status" aria-live="polite"
            className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-xl bg-emerald-400 px-4 py-3 text-center text-sm font-semibold text-zinc-950 shadow-xl">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirm && (
          <Modal
            title={confirm.kind === 'removeHabit' ? 'Remove habit?' : confirm.kind === 'reseed' ? 'Restore demo data?' : 'Delete everything?'}
            onClose={() => setConfirm(null)}
          >
            <p className="text-sm leading-relaxed text-zinc-300">
              {confirm.kind === 'removeHabit'
                ? 'Remove "' + confirm.habit.name + '" and its history? Linked goals switch to manual count.'
                : confirm.kind === 'reseed'
                  ? 'Replace current data with the labelled demo data?'
                  : 'Delete all habits, goals and history on this device?'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="danger" onClick={() => {
                if (confirm.kind === 'removeHabit') {
                  const id = confirm.habit.id;
                  setState((prev) => ({
                    ...prev,
                    habits: prev.habits.filter((h) => h.id !== id),
                    goals: prev.goals.map((g) => (g.habitId === id ? { ...g, habitId: null } : g)),
                  }));
                  if (editingId === id) resetHabitForm();
                  showToast('Habit removed.');
                } else if (confirm.kind === 'reseed') {
                  setState(seedState());
                  resetHabitForm();
                  showToast('Demo data restored.');
                } else {
                  setState(EMPTY_STATE);
                  resetHabitForm();
                  showToast('Everything deleted. Fresh start.');
                }
                setConfirm(null);
              }}>
                {confirm.kind === 'removeHabit' ? 'Remove habit' : confirm.kind === 'reseed' ? 'Restore demo data' : 'Delete everything'}
              </Button>
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </PageShell>
  );
}
