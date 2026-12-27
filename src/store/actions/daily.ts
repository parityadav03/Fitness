/** Everything a person does during a day: schedule, workouts, food and habits. */
import { EXERCISE } from '../../data/exercises';
import { newId } from '../../data/seed';
import { activeMealPlan, foodIn, readBlocks } from '../../domain/calendar';
import { chosenItems, mealDay } from '../../domain/nutrition';
import { commitmentBlockId, mealBlockId, type Proposal } from '../../domain/scheduler';
import { addDays, today } from '../../domain/time';
import { newRecords, type PersonalRecord } from '../../domain/training';
import type {
  Block, Commitment, Database, DateKey, DayMetrics, Food, Goal, ID, MealSlot, Measurement, Pin, WorkoutLog,
} from '../../domain/types';
import { change, getDb } from '../store';
import { audit, nameOf, tell } from './platform';

/* ---------- small helpers ---------- */

const pinsFor = (db: Database, userId: ID, date: DateKey) => ((db.pins[userId] ??= {})[date] ??= {});
const marksFor = (db: Database, userId: ID, date: DateKey) => ((db.marks[userId] ??= {})[date] ??= {});
const metricsFor = (db: Database, userId: ID, date: DateKey): DayMetrics => ((db.metrics[userId] ??= {})[date] ??= { steps: 0, water: 0, sleep: 0 });

/* ---------- schedule ---------- */

/** Apply a proposal the person has confirmed, with the new commitment if there is one. */
export function applyProposal(userId: ID, date: DateKey, proposal: Proposal, added?: Omit<Commitment, 'id' | 'userId'>): ID | undefined {
  const id = added ? newId('cm') : undefined;
  change((db) => {
    if (added && id) db.commitments.push({ ...added, id, userId });
    Object.assign(pinsFor(db, userId, date), proposal.pins);
    for (const b of proposal.unplaced) {
      marksFor(db, userId, date)[b.id] = 'skipped';
      pinsFor(db, userId, date)[b.id] = { start: b.start, length: b.end - b.start };
    }
  });
  return id;
}

export function addCommitment(userId: ID, c: Omit<Commitment, 'id' | 'userId'>): ID {
  const id = newId('cm');
  change((db) => {
    db.commitments.push({ ...c, id, userId });
  });
  return id;
}

export const updateCommitment = (id: ID, patch: Partial<Commitment>) =>
  change((db) => {
    const c = db.commitments.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    // Old confirmed times no longer apply to the new hours.
    for (const pins of Object.values(db.pins[c.userId] ?? {})) delete pins[commitmentBlockId(id)];
  });

export const removeCommitment = (id: ID) =>
  change((db) => {
    db.commitments = db.commitments.filter((c) => c.id !== id);
  });

/** Move a workout to another date. */
export function moveToDay(userId: ID, blockId: string, from: DateKey, to: DateKey) {
  change((db) => {
    const moves = (db.dayMoves[userId] ??= []);
    const old = moves.find((m) => m.blockId === blockId && m.to === from);
    if (old) {
      if (old.from === to) db.dayMoves[userId] = moves.filter((m) => m !== old);
      else old.to = to;
    } else moves.push({ blockId, from, to });
    delete pinsFor(db, userId, from)[blockId];
    delete marksFor(db, userId, from)[blockId];
    delete pinsFor(db, userId, to)[blockId];
  });
}

export const resetDay = (userId: ID, date: DateKey) =>
  change((db) => {
    if (db.pins[userId]) delete db.pins[userId][date];
    const marks = db.marks[userId]?.[date];
    if (marks) for (const id of Object.keys(marks)) if (marks[id] === 'skipped') delete marks[id];
  });

export interface DaySnapshot {
  pins: Record<string, Pin>;
  marks: Record<string, 'done' | 'skipped'>;
}

/** Remember a day before changing it, so the change can be undone. */
export const snapshotDay = (userId: ID, date: DateKey): DaySnapshot => {
  const db = getDb();
  return { pins: db.pins[userId]?.[date] ?? {}, marks: db.marks[userId]?.[date] ?? {} };
};

/** Put a day back, and remove a commitment that was added with the change. */
export const restoreDay = (userId: ID, date: DateKey, before: DaySnapshot, added?: ID) =>
  change((db) => {
    (db.pins[userId] ??= {})[date] = before.pins;
    (db.marks[userId] ??= {})[date] = before.marks;
    if (added) db.commitments = db.commitments.filter((c) => c.id !== added);
  });

/** Skip or restore a block. A skipped block keeps its place on the page but frees its time. */
export function setSkipped(userId: ID, date: DateKey, block: Block, skipped: boolean) {
  change((db) => {
    const marks = marksFor(db, userId, date);
    if (skipped) {
      marks[block.id] = 'skipped';
      pinsFor(db, userId, date)[block.id] = { start: block.start, length: block.end - block.start };
    } else {
      delete marks[block.id];
      delete pinsFor(db, userId, date)[block.id];
    }
  });
}

/**
 * Tick or untick a block. Meals also write the food log and personal training
 * writes a workout log, so progress and professionals see the same thing.
 */
export function setDone(userId: ID, date: DateKey, block: Block, done: boolean) {
  change((db) => {
    const marks = marksFor(db, userId, date);
    if (done) {
      marks[block.id] = 'done';
      // Hold its time, so later changes to the day cannot move something that already happened.
      if (!block.fixed) pinsFor(db, userId, date)[block.id] = { start: block.start, length: block.end - block.start };
    } else delete marks[block.id];

    if (block.ref?.kind === 'meal') {
      const slot = block.ref.slot;
      db.foodLogs = db.foodLogs.filter((l) => !(l.userId === userId && l.date === date && l.slot === slot && l.fromPlan));
      if (done) logPlannedMeal(db, userId, date, slot);
    }
    if (block.category === 'training' && block.ref?.kind === 'commitment') {
      db.workoutLogs = db.workoutLogs.filter((l) => !(l.userId === userId && l.date === date && !l.planId && l.title === block.title));
      if (done) {
        const minutes = block.end - block.start;
        db.workoutLogs.push({
          id: newId('wl'), userId, date, title: block.title, minutes, kcal: Math.round((7 * db.people[userId].weightKg * minutes) / 60 / 5) * 5,
          sets: [], plannedSets: 0, at: Date.now(),
        });
      }
    }
  });
}

function logPlannedMeal(db: Database, userId: ID, date: DateKey, slot: MealSlot) {
  const plan = activeMealPlan(db, userId);
  const meal = plan && mealDay(plan, date)?.meals.find((m) => m.slot === slot);
  if (!plan || !meal) return;
  for (const item of chosenItems(meal, db.swaps[userId]?.[date]?.[slot])) {
    db.foodLogs.push({ id: newId('fl'), userId, date, slot, foodId: item.foodId, qty: item.qty, fromPlan: true });
  }
}

/* ---------- training ---------- */

export function finishWorkout(log: Omit<WorkoutLog, 'id' | 'at'>, blockId?: string): { id: ID; records: PersonalRecord[] } {
  const id = newId('wl');
  const full: WorkoutLog = { ...log, id, at: Date.now() };
  const earlier = getDb().workoutLogs.filter((l) => l.userId === log.userId && !(l.date === log.date && l.dayId === log.dayId));
  const records = newRecords(full, earlier, EXERCISE);
  change((db) => {
    // Logging the same session twice in a day replaces the first entry.
    db.workoutLogs = db.workoutLogs.filter((l) => !(l.userId === log.userId && l.date === log.date && l.dayId && l.dayId === log.dayId));
    db.workoutLogs.push(full);
    if (blockId) {
      const block = readBlocks(db, log.userId, log.date).find((b) => b.id === blockId);
      marksFor(db, log.userId, log.date)[blockId] = 'done';
      if (block) pinsFor(db, log.userId, log.date)[blockId] = { start: block.start, length: block.end - block.start };
    }
    const plan = log.planId ? db.workoutPlans[log.planId] : undefined;
    if (plan) {
      const share = log.plannedSets ? Math.round((log.sets.length / log.plannedSets) * 100) : 100;
      tell(
        db, plan.proId, `${nameOf(db, log.userId)} finished ${log.title}`,
        `${share}% of sets in ${log.minutes} minutes${log.effort ? `, effort ${log.effort} of 10` : ''}.${log.note ? ` “${log.note}”` : ''}`, `client-${log.userId}`,
      );
    }
    audit(db, log.userId, `${nameOf(db, log.userId)} completed ${log.title}`);
  });
  return { id, records };
}

export const removeWorkoutLog = (id: ID) =>
  change((db) => {
    const log = db.workoutLogs.find((l) => l.id === id);
    if (!log) return;
    db.workoutLogs = db.workoutLogs.filter((l) => l.id !== id);
    if (log.planId && log.dayId) delete marksFor(db, log.userId, log.date)[`workout:${log.planId}:${log.dayId}`];
  });

/* ---------- food and water ---------- */

export function logFood(userId: ID, date: DateKey, slot: MealSlot, foodId: ID, qty: number) {
  change((db) => {
    const same = db.foodLogs.find((l) => l.userId === userId && l.date === date && l.slot === slot && l.foodId === foodId && !l.fromPlan);
    if (same) same.qty += qty;
    else db.foodLogs.push({ id: newId('fl'), userId, date, slot, foodId, qty, fromPlan: false });
    marksFor(db, userId, date)[mealBlockId(slot)] = 'done';
  });
}

export const setFoodQty = (id: ID, qty: number) =>
  change((db) => {
    const log = db.foodLogs.find((l) => l.id === id);
    if (log) log.qty = qty;
  });

export const removeFoodLog = (id: ID) =>
  change((db) => {
    const log = db.foodLogs.find((l) => l.id === id);
    if (!log) return;
    db.foodLogs = db.foodLogs.filter((l) => l.id !== id);
    if (!db.foodLogs.some((l) => l.userId === log.userId && l.date === log.date && l.slot === log.slot)) {
      delete marksFor(db, log.userId, log.date)[mealBlockId(log.slot)];
    }
  });

export function addCustomFood(userId: ID, food: Omit<Food, 'id' | 'ownerId' | 'ingredients'>): ID {
  const id = newId('food');
  change((db) => {
    db.customFoods[id] = { ...food, id, ownerId: userId, ingredients: [] };
  });
  return id;
}

/** Use one of the nutritionist's alternatives for a single date. */
export function chooseAlternative(userId: ID, date: DateKey, slot: MealSlot, index: number | undefined) {
  change((db) => {
    const day = ((db.swaps[userId] ??= {})[date] ??= {});
    if (index === undefined) delete day[slot];
    else day[slot] = index;
    const logged = db.foodLogs.some((l) => l.userId === userId && l.date === date && l.slot === slot && l.fromPlan);
    if (logged) {
      db.foodLogs = db.foodLogs.filter((l) => !(l.userId === userId && l.date === date && l.slot === slot && l.fromPlan));
      logPlannedMeal(db, userId, date, slot);
    }
  });
}

export const addWater = (userId: ID, date: DateKey, ml: number) =>
  change((db) => {
    const m = metricsFor(db, userId, date);
    m.water = Math.max(0, m.water + ml);
  });

export const setMetric = (userId: ID, date: DateKey, patch: Partial<DayMetrics>) =>
  change((db) => {
    Object.assign(metricsFor(db, userId, date), patch);
    if (patch.weight && date >= today()) db.people[userId].weightKg = patch.weight;
  });

export const addMeasurement = (m: Omit<Measurement, 'id'>) =>
  change((db) => {
    db.measurements = db.measurements.filter((x) => !(x.userId === m.userId && x.date === m.date));
    db.measurements.push({ ...m, id: newId('ms') });
    if (m.date >= today()) db.people[m.userId].weightKg = m.weightKg;
  });

/* ---------- habits, tasks and goals ---------- */

export const addHabit = (userId: ID, title: string) =>
  change((db) => {
    db.habits.push({ id: newId('hb'), userId, title: title.trim(), done: [] });
  });

export const toggleHabit = (id: ID, date: DateKey) =>
  change((db) => {
    const h = db.habits.find((x) => x.id === id);
    if (h) h.done = h.done.includes(date) ? h.done.filter((d) => d !== date) : [...h.done, date];
  });

export const removeHabit = (id: ID) =>
  change((db) => {
    db.habits = db.habits.filter((h) => h.id !== id);
  });

export const addTask = (userId: ID, title: string, due: DateKey) =>
  change((db) => {
    db.tasks.push({ id: newId('tk'), userId, title: title.trim(), due, done: false });
  });

export const toggleTask = (id: ID) =>
  change((db) => {
    const t = db.tasks.find((x) => x.id === id);
    if (t) t.done = !t.done;
  });

export const postponeTask = (id: ID) =>
  change((db) => {
    const t = db.tasks.find((x) => x.id === id);
    if (t) t.due = addDays(today(), 1);
  });

export const removeTask = (id: ID) =>
  change((db) => {
    db.tasks = db.tasks.filter((t) => t.id !== id);
  });

export const saveGoal = (goal: Omit<Goal, 'id'> & { id?: ID }) =>
  change((db) => {
    // One goal per measure keeps targets unambiguous across the app.
    const at = db.goals.findIndex((g) => g.userId === goal.userId && g.metric === goal.metric);
    if (at >= 0) db.goals[at] = { ...goal, id: db.goals[at].id };
    else db.goals.push({ ...goal, id: goal.id ?? newId('gl') });
    if (goal.metric === 'weight') db.people[goal.userId].targetWeightKg = goal.target;
  });

export const removeGoal = (id: ID) =>
  change((db) => {
    db.goals = db.goals.filter((g) => g.id !== id);
  });

/** Foods this person can log: the shared list plus their own. */
export const myFoods = (db: Database, userId: ID): Food[] => Object.values(db.customFoods).filter((f) => f.ownerId === userId);
export { foodIn };
