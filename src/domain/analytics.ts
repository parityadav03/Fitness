/** Turns raw records into daily statistics, periods, comparisons and goal progress. */
import { historyFor, LIVE_DAYS, LIVE_WORKOUT_DAYS } from '../data/history';
import { activeMealPlan, foodIn, readBlocks } from './calendar';
import { dailyTarget, sumLogs } from './nutrition';
import { addDays, addMonths, duration, formatDate, fromKey, startOfWeek, today, weekOf, WEEKDAYS_SHORT, weekdayOf } from './time';
import type { Database, DateKey, Goal, GoalMetric, Habit, ID, Macros } from './types';

export interface DayStats extends Macros {
  date: DateKey;
  steps: number;
  water: number;
  /** Minutes slept. */
  sleep: number;
  weight?: number;
  planned: number;
  done: number;
  /** Active energy: training plus walking. */
  burned: number;
  /** Share of the day's food, water, sleep and step targets reached, 0 to 1. */
  goals: number;
  logged: boolean;
}

export interface Targets {
  steps: number;
  water: number;
  sleep: number;
  macros: Macros;
}

export function targetsFor(db: Database, userId: ID): Targets {
  const goal = (m: GoalMetric) => db.goals.find((g) => g.userId === userId && g.metric === m)?.target;
  const macros = activeMealPlan(db, userId)?.target ?? dailyTarget(db.people[userId]);
  return {
    steps: goal('steps') ?? 8000,
    water: goal('water') ?? 2250,
    sleep: goal('sleep') ?? 435,
    macros: goal('protein') ? { ...macros, protein: goal('protein')! } : macros,
  };
}

const statsMemo = new WeakMap<Database, Map<string, DayStats>>();

export function dayStats(db: Database, userId: ID, date: DateKey): DayStats {
  let days = statsMemo.get(db);
  if (!days) statsMemo.set(db, (days = new Map()));
  const key = `${userId}|${date}`;
  let stats = days.get(key);
  if (!stats) days.set(key, (stats = compute(db, userId, date)));
  return stats;
}

function compute(db: Database, userId: ID, date: DateKey): DayStats {
  const person = db.people[userId];
  const old = historyFor(person, db.seedDate).get(date);
  const live = !old || date >= addDays(db.seedDate, -LIVE_DAYS);
  const liveTraining = !old || date >= addDays(db.seedDate, -LIVE_WORKOUT_DAYS);
  const metric = db.metrics[userId]?.[date];
  const logs = live ? db.foodLogs.filter((l) => l.userId === userId && l.date === date) : [];
  const food: Macros = live ? sumLogs(logs, foodIn(db)) : old!;
  const steps = metric?.steps ?? (live ? 0 : old!.steps);
  const water = metric?.water ?? (live ? 0 : old!.water);
  const sleep = metric?.sleep ?? (live ? 0 : old!.sleep);
  const measured = db.measurements.find((m) => m.userId === userId && m.date === date)?.weightKg;

  let planned = old?.planned ?? 0;
  let done = old?.done ?? 0;
  let trained = done * 260;
  if (liveTraining) {
    const sessions = db.workoutLogs.filter((l) => l.userId === userId && l.date === date);
    const blocks = readBlocks(db, userId, date).filter((b) => b.category === 'training');
    done = sessions.length;
    planned = Math.max(blocks.length, done);
    trained = sessions.reduce((n, l) => n + l.kcal, 0);
  }
  const t = targetsFor(db, userId);
  const met = [
    food.kcal > 0 && Math.abs(food.kcal - t.macros.kcal) <= t.macros.kcal * 0.12,
    food.protein >= t.macros.protein * 0.9,
    steps >= t.steps * 0.95,
    water >= t.water * 0.95,
    sleep >= t.sleep * 0.95,
  ].filter(Boolean).length;
  return {
    date, steps, water, sleep, planned, done,
    weight: measured ?? metric?.weight ?? (live ? undefined : old!.weight),
    kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat,
    burned: Math.round(trained + steps * 0.00055 * person.weightKg),
    goals: met / 5,
    logged: live ? logs.length > 0 : true,
  };
}

/* ---------- periods ---------- */

export type Range = 'day' | 'week' | 'month' | 'year';
export const RANGES: { id: Range; label: string; previous: string }[] = [
  { id: 'day', label: 'Day', previous: 'the day before' },
  { id: 'week', label: 'Week', previous: 'the 7 days before' },
  { id: 'month', label: 'Month', previous: 'the 30 days before' },
  { id: 'year', label: 'Year', previous: 'the 12 months before' },
];

export interface Period {
  from: DateKey;
  to: DateKey;
}

export function periodOf(range: Range, end: DateKey): Period {
  if (range === 'day') return { from: end, to: end };
  if (range === 'week') return { from: addDays(end, -6), to: end };
  if (range === 'month') return { from: addDays(end, -29), to: end };
  return { from: addMonths(end, -11), to: end };
}

/** Move a period backwards or forwards by its own length. */
export function shiftPeriod(range: Range, end: DateKey, by: number): DateKey {
  if (range === 'year') {
    const d = fromKey(end);
    d.setFullYear(d.getFullYear() + by);
    const key = `${d.getFullYear()}${end.slice(4)}`;
    return key > today() ? today() : key;
  }
  const next = addDays(end, by * (range === 'day' ? 1 : range === 'week' ? 7 : 30));
  return next > today() ? today() : next;
}

export function periodLabel(range: Range, end: DateKey): string {
  const { from, to } = periodOf(range, end);
  if (range === 'day') return formatDate(end, 'long');
  if (range === 'year') return `${formatDate(from, 'month')} to ${formatDate(to, 'month')}`;
  return `${formatDate(from, 'short')} to ${formatDate(to, 'short')}`;
}

export const datesBetween = ({ from, to }: Period): DateKey[] => {
  const out: DateKey[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

export interface Summary extends Macros {
  days: number;
  steps: number;
  water: number;
  sleep: number;
  weight?: number;
  planned: number;
  done: number;
  burned: number;
  goals: number;
}

const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

/** Averages for a set of days. An unfinished today is left out unless it is the only day. */
export function summarise(days: DayStats[]): Summary {
  const full = days.length > 1 ? days.filter((d) => d.date !== today()) : days;
  const fed = full.filter((d) => d.logged);
  const weights = days.map((d) => d.weight).filter((w): w is number => w !== undefined);
  return {
    days: full.filter((d) => d.logged || d.steps || d.sleep).length,
    kcal: mean(fed.map((d) => d.kcal)), protein: mean(fed.map((d) => d.protein)), carbs: mean(fed.map((d) => d.carbs)), fat: mean(fed.map((d) => d.fat)),
    steps: mean(full.map((d) => d.steps)), water: mean(full.map((d) => d.water)), sleep: mean(full.filter((d) => d.sleep).map((d) => d.sleep)),
    weight: weights.length ? weights[weights.length - 1] : undefined,
    planned: days.reduce((n, d) => n + d.planned, 0), done: days.reduce((n, d) => n + d.done, 0),
    burned: mean(full.map((d) => d.burned)), goals: mean(full.map((d) => d.goals)),
  };
}

export interface Bucket {
  key: string;
  label: string;
  title: string;
  stats: Summary;
}

/** Chart points: one per day for a week or month, one per month for a year. */
export function bucketsFor(db: Database, userId: ID, range: Range, end: DateKey): Bucket[] {
  const dates = datesBetween(periodOf(range, end));
  if (range === 'year') {
    const months = new Map<string, DateKey[]>();
    for (const d of dates) months.set(d.slice(0, 7), [...(months.get(d.slice(0, 7)) ?? []), d]);
    return [...months].map(([key, list]) => ({
      key, label: fromKey(list[0]).toLocaleDateString('en-IN', { month: 'short' }), title: formatDate(list[0], 'month'),
      stats: summarise(list.map((d) => dayStats(db, userId, d))),
    }));
  }
  return dates.map((d) => ({
    key: d, label: range === 'week' ? WEEKDAYS_SHORT[weekdayOf(d)] : String(fromKey(d).getDate()), title: formatDate(d),
    stats: summarise([dayStats(db, userId, d)]),
  }));
}

export const summaryFor = (db: Database, userId: ID, range: Range, end: DateKey) =>
  summarise(datesBetween(periodOf(range, end)).map((d) => dayStats(db, userId, d)));

export function previousEnd(range: Range, end: DateKey): DateKey {
  if (range === 'year') return addMonths(end, -11) > end ? end : addDays(addMonths(end, -11), -1);
  return addDays(end, range === 'day' ? -1 : range === 'week' ? -7 : -30);
}

export const change = (now: number, before: number) => (before ? (now - before) / before : 0);

/* ---------- consistency, streaks and goals ---------- */

export function consistency(db: Database, userId: ID, from: DateKey, to: DateKey) {
  const days = datesBetween({ from, to }).map((d) => dayStats(db, userId, d));
  const planned = days.reduce((n, d) => n + d.planned, 0);
  const done = days.reduce((n, d) => n + d.done, 0);
  return { planned, done, rate: planned ? done / planned : 0 };
}

/** Share of planned meals marked as eaten. */
export function mealAdherence(db: Database, userId: ID, from: DateKey, to: DateKey) {
  let planned = 0;
  let done = 0;
  for (const d of datesBetween({ from, to })) {
    for (const b of readBlocks(db, userId, d)) {
      if (b.category !== 'meal' || !b.proId) continue;
      planned++;
      const followed = db.foodLogs.some((l) => l.userId === userId && l.date === d && l.fromPlan && b.id === `meal:${l.slot}`);
      if (followed) done++;
    }
  }
  return { planned, done, rate: planned ? done / planned : 0 };
}

export function streak(habit: Habit, date: DateKey = today()): number {
  const done = new Set(habit.done);
  let cursor = done.has(date) ? date : addDays(date, -1);
  let n = 0;
  while (done.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/** Weeks in a row, up to now, in which at least three quarters of planned workouts were done. */
export function weekStreak(db: Database, userId: ID): number {
  let n = 0;
  let monday = addDays(startOfWeek(today()), -7);
  for (let i = 0; i < 52; i++) {
    const c = consistency(db, userId, monday, addDays(monday, 6));
    if (!c.planned || c.rate < 0.75) break;
    n++;
    monday = addDays(monday, -7);
  }
  return n;
}

export const GOAL_METRICS: Record<GoalMetric, { label: string; unit: string; hint: string; step: number; min: number; max: number }> = {
  weight: { label: 'Reach a weight', unit: 'kg', hint: 'Target body weight', step: 0.5, min: 35, max: 200 },
  workouts: { label: 'Workouts each week', unit: 'a week', hint: 'Sessions completed, Monday to Sunday', step: 1, min: 1, max: 14 },
  steps: { label: 'Daily steps', unit: 'steps', hint: 'Average over the last 7 days', step: 500, min: 1000, max: 40000 },
  sleep: { label: 'Nightly sleep', unit: 'min', hint: 'Average over the last 7 nights', step: 15, min: 240, max: 720 },
  protein: { label: 'Daily protein', unit: 'g', hint: 'Average over the last 7 days', step: 5, min: 20, max: 300 },
  water: { label: 'Daily water', unit: 'ml', hint: 'Average over the last 7 days', step: 250, min: 500, max: 6000 },
};

/** A goal value in its own unit, such as "7 h 30 min", "2.5 L" or "66 kg". */
export function formatGoal(metric: GoalMetric, n: number): string {
  if (metric === 'sleep') return duration(n);
  if (metric === 'water') return `${(n / 1000).toFixed(2).replace(/0$/, '')} L`;
  if (metric === 'weight') return `${Math.round(n * 10) / 10} kg`;
  return `${Math.round(n).toLocaleString('en-IN')}${metric === 'protein' ? ' g' : ''}`;
}

export const goalText = (g: Goal, current: number) =>
  g.metric === 'weight' ? `${formatGoal('weight', current)}, aiming for ${formatGoal('weight', g.target)}` : `${formatGoal(g.metric, current)} of ${formatGoal(g.metric, g.target)}`;

export function latestWeight(db: Database, userId: ID): number {
  for (let i = 0, d = today(); i < 120; i++, d = addDays(d, -1)) {
    const w = dayStats(db, userId, d).weight;
    if (w) return w;
  }
  return db.people[userId].weightKg;
}

export interface GoalProgress {
  current: number;
  pct: number;
}

export function goalProgress(db: Database, goal: Goal): GoalProgress {
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  if (goal.metric === 'weight') {
    const current = latestWeight(db, goal.userId);
    const start = goal.start ?? current;
    return { current, pct: start === goal.target ? 1 : clamp((start - current) / (start - goal.target)) };
  }
  if (goal.metric === 'workouts') {
    const done = weekOf(today()).filter((d) => d <= today()).reduce((n, d) => n + dayStats(db, goal.userId, d).done, 0);
    return { current: done, pct: clamp(done / goal.target) };
  }
  const s = summaryFor(db, goal.userId, 'week', today());
  const current = goal.metric === 'steps' ? s.steps : goal.metric === 'sleep' ? s.sleep : goal.metric === 'protein' ? s.protein : s.water;
  return { current: Math.round(current), pct: clamp(current / goal.target) };
}
