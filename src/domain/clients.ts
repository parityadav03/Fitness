/**
 * What a professional can conclude about a client. Everything here is worked out
 * from `clientView` and the professional's own plans, so it can never reveal an
 * area the client has not shared.
 */
import { clientView, type ClientView } from './access';
import { foodIn, readBlocks } from './calendar';
import { mealDay, sumLogs } from './nutrition';
import type { Span } from './scheduler';
import { addDays, daysBetween, formatDate, keyOf, today } from './time';
import { planDay } from './training';
import type { Block, Database, DateKey, ID, Kind, MealPlan, WorkoutPlan } from './types';

export const viewOf = (db: Database, proId: ID, userId: ID) => clientView(db, proId, userId, readBlocks);

/** The plan this professional wrote and the client follows now. */
export const ownWorkoutPlan = (db: Database, proId: ID, userId: ID) =>
  Object.values(db.workoutPlans).find((p) => p.userId === userId && p.proId === proId && p.status === 'active');
export const ownMealPlan = (db: Database, proId: ID, userId: ID) =>
  Object.values(db.mealPlans).find((p) => p.userId === userId && p.proId === proId && p.status === 'active');

export interface Followed {
  planned: number;
  done: number;
  rate: number;
}

const followed = (planned: number, done: number): Followed => ({ planned, done, rate: planned ? done / planned : 0 });

/** Count planned items in a period. What is still ahead today only counts once it is done. */
function tally(from: DateKey, to: DateKey, plannedOn: (d: DateKey) => number, doneOn: (d: DateKey) => number): Followed {
  let planned = 0;
  let done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const did = doneOn(d);
    done += did;
    planned += d < today() ? Math.max(plannedOn(d), did) : did;
  }
  return followed(planned, done);
}

/** Sessions of a plan that were finished. Undefined when workouts are not shared. */
export function sessionsFollowed(view: ClientView, plan: WorkoutPlan | undefined, from: DateKey, to: DateKey = today()): Followed | undefined {
  if (!view.workouts || !plan) return undefined;
  const days = new Map<DateKey, Set<ID>>();
  for (const l of view.workouts.logs) if (l.planId === plan.id && l.dayId) days.set(l.date, (days.get(l.date) ?? new Set()).add(l.dayId));
  return tally(from, to, (d) => (planDay(plan, d)?.exercises.length ? 1 : 0), (d) => days.get(d)?.size ?? 0);
}

/** Planned meals that were eaten. Undefined when the food log is not shared. */
export function mealsFollowed(view: ClientView, plan: MealPlan | undefined, from: DateKey, to: DateKey = today()): Followed | undefined {
  if (!view.nutrition || !plan) return undefined;
  const days = new Map<DateKey, Set<string>>();
  for (const l of view.nutrition.logs) if (l.fromPlan) days.set(l.date, (days.get(l.date) ?? new Set()).add(l.slot));
  return tally(from, to, (d) => mealDay(plan, d)?.meals.filter((m) => m.items.length).length ?? 0, (d) => days.get(d)?.size ?? 0);
}

export interface ClientSummary {
  view: ClientView;
  plan?: WorkoutPlan | MealPlan;
  /** The last four weeks. Undefined when not shared or without a plan. */
  month?: Followed;
  week?: Followed;
  last?: { at: number; text: string };
  attention?: { text: string; action: 'plan' | 'feedback' };
}

export function summariseClient(db: Database, proId: ID, userId: ID): ClientSummary | null {
  const view = viewOf(db, proId, userId);
  if (!view) return null;
  const kind = view.connection.kind;
  const training = kind === 'trainer' ? ownWorkoutPlan(db, proId, userId) : undefined;
  const meals = kind === 'nutritionist' ? ownMealPlan(db, proId, userId) : undefined;
  const plan = training ?? meals;
  const since = (days: number) => {
    const start = addDays(today(), -days);
    return kind === 'trainer' ? sessionsFollowed(view, training, start) : mealsFollowed(view, meals, start);
  };
  const summary: ClientSummary = { view, plan, month: since(28), week: since(7), last: lastActivity(db, view, kind) };
  summary.attention = needsAttention(db, summary, training);
  return summary;
}

export const summariesFor = (db: Database, proId: ID): ClientSummary[] =>
  Object.values(db.connections)
    .filter((c) => c.proId === proId && c.status === 'active')
    .map((c) => summariseClient(db, proId, c.userId))
    .filter((s) => s !== null)
    .sort((a, b) => a.view.basics.name.localeCompare(b.view.basics.name));

function lastActivity(db: Database, view: ClientView, kind: Kind): ClientSummary['last'] {
  if (kind === 'trainer') {
    const log = view.workouts?.logs.reduce((a, b) => (b.at > a.at ? b : a), view.workouts.logs[0]);
    return log && { at: log.at, text: `Finished ${log.title}` };
  }
  const dates = view.nutrition?.logs.map((l) => l.date) ?? [];
  if (!dates.length) return undefined;
  const date = dates.reduce((a, b) => (b > a ? b : a));
  const total = sumLogs(view.nutrition!.logs.filter((l) => l.date === date), foodIn(db));
  return { at: date === today() ? Date.now() : new Date(`${date}T20:00`).getTime(), text: `Logged ${Math.round(total.kcal).toLocaleString('en-IN')} kcal` };
}

/** The one thing most worth doing for this client now, if there is one. */
function needsAttention(db: Database, s: ClientSummary, training: WorkoutPlan | undefined): ClientSummary['attention'] {
  const { connection } = s.view;
  if (!s.plan) return { text: `Joined you ${connection.respondedAt ? formatDate(keyOf(new Date(connection.respondedAt)), 'short') : 'recently'} and has no plan yet`, action: 'plan' };
  if (training) {
    const end = addDays(training.startDate, training.weeks * 7 - 1);
    const left = daysBetween(today(), end);
    if (left <= 14) return { text: left < 0 ? `Plan ended on ${formatDate(end, 'short')}` : `Plan ends on ${formatDate(end, 'short')}`, action: 'plan' };
  }
  const what = connection.kind === 'trainer' ? 'sessions' : 'planned meals';
  if (s.week && s.week.planned >= 2 && s.week.rate < 0.6) return { text: `${s.week.done} of ${s.week.planned} ${what} in the last 7 days`, action: 'feedback' };
  const lastNote = Math.max(0, ...db.feedback.filter((f) => f.proId === connection.proId && f.userId === connection.userId).map((f) => f.at));
  const quiet = Math.floor((Date.now() - (lastNote || (connection.respondedAt ?? Date.now()))) / 86_400_000);
  if (quiet >= 10) return { text: lastNote ? `No feedback from you for ${quiet} days` : 'No feedback from you yet', action: 'feedback' };
  return undefined;
}

/** Open stretches between the busy times a client shares. */
export function openTimes(blocks: Block[], min: number): Span[] {
  const busy = blocks.filter((b) => b.state !== 'skipped').sort((a, b) => a.start - b.start);
  const out: Span[] = [];
  let cursor = busy[0]?.end ?? 0;
  for (const b of busy) {
    if (b.start - cursor >= min) out.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  return out;
}

/** The next date that falls on a weekday, counting today. */
export function nextDateOn(weekday: number, from: DateKey = today()): DateKey {
  for (let i = 0, d = from; i < 7; i++, d = addDays(d, 1)) if (new Date(`${d}T12:00`).getDay() === weekday) return d;
  return from;
}
