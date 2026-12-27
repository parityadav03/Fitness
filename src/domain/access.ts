/**
 * What a professional may see about a client.
 *
 * Professional screens never read a client's records directly. They call
 * `clientView`, which returns only the areas the client has granted, so a
 * revoked permission removes the data itself and not just the panel showing it.
 */
import type {
  Access, Allergen, Block, Connection, Database, DateKey, Diet, FoodLog, Goal, ID, Kind, MealPlan, Measurement, Person, TeamNote, WorkoutLog,
  WorkoutPlan, DayMetrics,
} from './types';

export const NO_ACCESS: Access = {
  schedule: 'none', workouts: false, nutrition: false, body: false, sleep: false, allergies: false, coordinate: false,
};

/** Suggested starting point for a new request. The client can change every item before sending. */
export const suggestedAccess = (kind: Kind): Access =>
  kind === 'trainer'
    ? { schedule: 'busy', workouts: true, nutrition: false, body: true, sleep: true, allergies: false, coordinate: true }
    : { schedule: 'busy', workouts: false, nutrition: true, body: true, sleep: false, allergies: true, coordinate: true };

export type AccessKey = keyof Access;

export const ACCESS_ITEMS: { key: Exclude<AccessKey, 'schedule'>; label: string; detail: string }[] = [
  { key: 'workouts', label: 'Workouts', detail: 'Completed sessions, sets, weights and records' },
  { key: 'nutrition', label: 'Food log', detail: 'Meals, calories, protein and water' },
  { key: 'body', label: 'Body measurements', detail: 'Weight history and measurements' },
  { key: 'sleep', label: 'Sleep and steps', detail: 'Hours slept and daily movement' },
  { key: 'allergies', label: 'Diet and allergies', detail: 'What you eat, avoid and spend on food' },
  { key: 'coordinate', label: 'Work with my other professionals', detail: 'See their plans for you and share notes' },
];

export const SCHEDULE_LEVELS: { value: Access['schedule']; label: string; detail: string }[] = [
  { value: 'none', label: 'Hidden', detail: 'They see nothing' },
  { value: 'busy', label: 'Free or busy', detail: 'Times only, no titles' },
  { value: 'full', label: 'Full details', detail: 'Titles and times' },
];

export function describeAccess(a: Access): string {
  const parts = ACCESS_ITEMS.filter((i) => i.key !== 'coordinate' && a[i.key]).map((i) => i.label.toLowerCase());
  if (a.schedule !== 'none') parts.unshift(a.schedule === 'full' ? 'full schedule' : 'free or busy times');
  return parts.length ? parts.join(', ') : 'nothing yet';
}

export function changesBetween(before: Access, after: Access): string[] {
  const out: string[] = [];
  if (before.schedule !== after.schedule) {
    out.push(after.schedule === 'none' ? 'Hid the schedule' : after.schedule === 'busy' ? 'Limited the schedule to free or busy' : 'Shared the full schedule');
  }
  for (const item of ACCESS_ITEMS) {
    if (before[item.key] !== after[item.key]) out.push(`${after[item.key] ? 'Granted' : 'Removed'} ${item.label.toLowerCase()}`);
  }
  return out;
}

/** What any professional sees once a person writes to them. */
export type Basics = Pick<
  Person,
  'id' | 'name' | 'portrait' | 'photoUrl' | 'age' | 'gender' | 'city' | 'level' | 'aims' | 'occupation' | 'jobTitle' | 'languages' | 'coaching' | 'windows' | 'workoutMin' | 'workoutDays'
>;

export const basicsOf = (p: Person): Basics => ({
  id: p.id, name: p.name, portrait: p.portrait, photoUrl: p.photoUrl, age: p.age, gender: p.gender, city: p.city, level: p.level, aims: p.aims,
  occupation: p.occupation, jobTitle: p.jobTitle, languages: p.languages, coaching: p.coaching, windows: p.windows, workoutMin: p.workoutMin, workoutDays: p.workoutDays,
});

export interface ClientView {
  connection: Connection;
  /** Always visible: who the client is and what they want. */
  basics: Basics;
  schedule?: { detail: 'busy' | 'full'; blocks: (date: DateKey) => Block[] };
  workouts?: { logs: WorkoutLog[] };
  nutrition?: { logs: FoodLog[]; water: (date: DateKey) => number };
  body?: { weightKg: number; heightCm: number; targetWeightKg?: number; measurements: Measurement[] };
  sleep?: { metrics: Record<DateKey, DayMetrics> };
  diet?: { diet: Diet; allergies: Allergen[]; foodBudget: number };
  goals: Goal[];
  /** The other professionals' active plans, when both sides allow coordination. */
  team?: { pros: { id: ID; name: string; kind: Kind }[]; workoutPlan?: WorkoutPlan; mealPlan?: MealPlan; notes: TeamNote[] };
}

export type DayReader = (db: Database, userId: ID, date: DateKey) => Block[];

export const activeConnection = (db: Database, userId: ID, proId: ID) =>
  Object.values(db.connections).find((c) => c.userId === userId && c.proId === proId && c.status === 'active');

export function clientView(db: Database, proId: ID, userId: ID, readDay: DayReader): ClientView | null {
  const connection = activeConnection(db, userId, proId);
  const person = db.people[userId];
  if (!connection || !person) return null;
  const a = connection.access;
  const view: ClientView = {
    connection,
    basics: basicsOf(person),
    goals: db.goals.filter((g) => g.userId === userId && goalVisible(g, a)),
  };
  if (a.schedule !== 'none') {
    const shown = a.schedule === 'full' ? titlesOnly : (blocks: Block[]) => busyTimes(blocks, proId);
    view.schedule = { detail: a.schedule, blocks: (date) => shown(readDay(db, userId, date)) };
  }
  if (a.workouts) view.workouts = { logs: db.workoutLogs.filter((l) => l.userId === userId) };
  if (a.nutrition) {
    view.nutrition = {
      logs: db.foodLogs.filter((l) => l.userId === userId),
      water: (date) => db.metrics[userId]?.[date]?.water ?? 0,
    };
  }
  if (a.body) {
    view.body = {
      weightKg: person.weightKg, heightCm: person.heightCm, targetWeightKg: person.targetWeightKg,
      measurements: db.measurements.filter((m) => m.userId === userId),
    };
  }
  if (a.sleep) view.sleep = { metrics: db.metrics[userId] ?? {} };
  if (a.allergies) view.diet = { diet: person.diet, allergies: person.allergies, foodBudget: person.foodBudget };

  if (a.coordinate) {
    const others = Object.values(db.connections).filter((c) => c.userId === userId && c.status === 'active' && c.proId !== proId && c.access.coordinate);
    const ids = new Set(others.map((c) => c.proId));
    if (ids.size) {
      view.team = {
        pros: others.map((c) => ({ id: c.proId, name: db.pros[c.proId]?.name ?? '', kind: c.kind })),
        workoutPlan: Object.values(db.workoutPlans).find((p) => p.userId === userId && p.status === 'active' && ids.has(p.proId)),
        mealPlan: Object.values(db.mealPlans).find((p) => p.userId === userId && p.status === 'active' && ids.has(p.proId)),
        notes: db.teamNotes.filter((n) => n.userId === userId && (n.proId === proId || ids.has(n.proId))).sort((x, y) => y.at - x.at),
      };
    }
  }
  return view;
}

/** Titles and times. Dish names and notes stay out, because they belong to other permissions. */
const titlesOnly = (blocks: Block[]): Block[] =>
  blocks.map(({ id, title, category, start, end, fixed, nest, host, source, state }) => ({ id, title, category, start, end, fixed, nest, host, source, state }));

/** Free or busy: neighbouring items merge into one span, so not even their number is visible. */
function busyTimes(blocks: Block[], proId: ID): Block[] {
  const spans: Block[] = [];
  const others = blocks.filter((b) => b.proId !== proId && b.state !== 'skipped').sort((x, y) => x.start - y.start);
  for (const b of others) {
    const last = spans[spans.length - 1];
    if (last && b.start <= last.end + 5) last.end = Math.max(last.end, b.end);
    else spans.push({ id: `busy-${spans.length}`, title: 'Busy', category: 'work', start: b.start, end: b.end, fixed: true, source: 'routine', state: 'planned' });
  }
  return [...spans, ...titlesOnly(blocks.filter((b) => b.proId === proId))].sort((x, y) => x.start - y.start);
}

function goalVisible(goal: Goal, a: Access): boolean {
  if (goal.metric === 'weight') return a.body;
  if (goal.metric === 'workouts') return a.workouts;
  if (goal.metric === 'steps' || goal.metric === 'sleep') return a.sleep;
  return a.nutrition;
}
