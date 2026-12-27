/** Reads the shared database and turns it into a schedulable day. */
import { EXERCISE } from '../data/exercises';
import { FOOD } from '../data/foods';
import { chosenItems, describeItems, mealDay, SLOTS, slotLabel, type FoodLookup } from './nutrition';
import { buildDay, workoutBlockId, type DayInput, type DayPlan, type WorkoutToday } from './scheduler';
import { weekdayOf } from './time';
import { estimateMinutes, planDay } from './training';
import type { Database, DateKey, ID, MealPlan, WorkoutDay, WorkoutPlan } from './types';

export const foodIn = (db: Database): FoodLookup => (id) => FOOD[id] ?? db.customFoods[id];

export const activeWorkoutPlan = (db: Database, userId: ID): WorkoutPlan | undefined =>
  Object.values(db.workoutPlans).find((p) => p.userId === userId && p.status === 'active');

export const activeMealPlan = (db: Database, userId: ID): MealPlan | undefined =>
  Object.values(db.mealPlans).find((p) => p.userId === userId && p.status === 'active');

export interface ScheduledWorkout {
  plan: WorkoutPlan;
  day: WorkoutDay;
  blockId: string;
  minutes: number;
  moved: boolean;
}

/** Workouts on a date, after any that were moved to or away from it. */
export function workoutsOn(db: Database, userId: ID, date: DateKey): ScheduledWorkout[] {
  const plan = activeWorkoutPlan(db, userId);
  if (!plan) return [];
  const moves = db.dayMoves[userId] ?? [];
  const out: ScheduledWorkout[] = [];
  const add = (day: WorkoutDay, moved: boolean) => {
    if (day.exercises.length) out.push({ plan, day, moved, blockId: workoutBlockId(plan.id, day.id), minutes: estimateMinutes(day.exercises, EXERCISE) });
  };
  const own = planDay(plan, date);
  if (own && !moves.some((m) => m.from === date && m.blockId === workoutBlockId(plan.id, own.id))) add(own, false);
  for (const m of moves) {
    if (m.to !== date) continue;
    const day = plan.days.find((d) => workoutBlockId(plan.id, d.id) === m.blockId);
    if (day && !out.some((o) => o.day.id === day.id)) add(day, true);
  }
  return out;
}

export function dayInput(db: Database, userId: ID, date: DateKey): DayInput {
  const person = db.people[userId];
  const weekday = weekdayOf(date);
  const food = foodIn(db);
  const plan = activeMealPlan(db, userId);
  const planned = plan && mealDay(plan, date);
  const swaps = db.swaps[userId]?.[date];

  const meals: DayInput['meals'] = {};
  for (const { id } of SLOTS) {
    const meal = planned?.meals.find((m) => m.slot === id);
    const items = meal ? chosenItems(meal, swaps?.[id]) : [];
    meals[id] = items.length ? { title: slotLabel(id), detail: describeItems(items, food), proId: plan!.proId } : { title: slotLabel(id) };
  }

  return {
    person, date, weekday, meals,
    commitments: db.commitments.filter((c) => c.userId === userId && (c.date ? c.date === date : c.weekdays?.includes(weekday))),
    workouts: workoutsOn(db, userId, date).map((w): WorkoutToday => ({
      planId: w.plan.id, dayId: w.day.id, title: w.day.title, minutes: w.minutes, proId: w.plan.proId, moved: w.moved,
    })),
    pins: db.pins[userId]?.[date] ?? {},
    states: db.marks[userId]?.[date] ?? {},
  };
}

/** Days are rebuilt only when the database changes. */
const memo = new WeakMap<Database, Map<string, DayPlan>>();

export function dayPlan(db: Database, userId: ID, date: DateKey): DayPlan {
  let days = memo.get(db);
  if (!days) memo.set(db, (days = new Map()));
  const key = `${userId}|${date}`;
  let day = days.get(key);
  if (!day) days.set(key, (day = buildDay(dayInput(db, userId, date))));
  return day;
}

export const readBlocks = (db: Database, userId: ID, date: DateKey) => dayPlan(db, userId, date).blocks;
