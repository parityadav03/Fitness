import type { DateKey, Exercise, ID, PlanExercise, SetLog, WorkoutDay, WorkoutLog, WorkoutPlan } from './types';
import { addDays, weekdayOf } from './time';

/** Planned length in minutes: warm-up and cool-down, a minute to set up each exercise, then work and rest. Rounded to 5. */
export function estimateMinutes(exercises: PlanExercise[], lookup: Record<ID, Exercise>): number {
  if (!exercises.length) return 0;
  const seconds = exercises.reduce((sum, e) => {
    const timed = lookup[e.exerciseId]?.measure === 'time';
    return sum + 60 + e.sets * ((timed ? e.reps : 55) + e.restSec);
  }, 480);
  return Math.max(15, Math.round(seconds / 300) * 5);
}

export function estimateKcal(exercises: PlanExercise[], lookup: Record<ID, Exercise>, weightKg: number, minutes: number): number {
  if (!exercises.length) return 0;
  const met = exercises.reduce((sum, e) => sum + (lookup[e.exerciseId]?.met ?? 4), 0) / exercises.length;
  return Math.round((met * weightKg * minutes) / 60 / 5) * 5;
}

export const planDay = (plan: WorkoutPlan, date: DateKey): WorkoutDay | undefined =>
  date >= plan.startDate && date < addDays(plan.startDate, plan.weeks * 7)
    ? plan.days.find((d) => d.weekday === weekdayOf(date))
    : undefined;

export const totalSets = (day: WorkoutDay) => day.exercises.reduce((n, e) => n + e.sets, 0);

export const volume = (sets: SetLog[]) => sets.reduce((sum, s) => sum + s.reps * s.weightKg, 0);

export interface PersonalRecord {
  exerciseId: ID;
  /** Kilograms, repetitions or seconds, depending on how the exercise is measured. */
  best: number;
  reps: number;
  date: DateKey;
}

const scoreOf = (set: SetLog, exercise: Exercise | undefined) => (exercise?.measure === 'weight' ? set.weightKg : set.reps);

export function personalRecords(logs: WorkoutLog[], lookup: Record<ID, Exercise>): PersonalRecord[] {
  const best = new Map<ID, PersonalRecord>();
  for (const log of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const set of log.sets) {
      const value = scoreOf(set, lookup[set.exerciseId]);
      const old = best.get(set.exerciseId);
      if (value > 0 && (!old || value > old.best)) best.set(set.exerciseId, { exerciseId: set.exerciseId, best: value, reps: set.reps, date: log.date });
    }
  }
  return [...best.values()].sort((a, b) => b.date.localeCompare(a.date) || b.best - a.best);
}

/** Records in `log` that beat everything before it. First-ever attempts do not count. */
export function newRecords(log: WorkoutLog, earlier: WorkoutLog[], lookup: Record<ID, Exercise>): PersonalRecord[] {
  const old = new Map(personalRecords(earlier, lookup).map((r) => [r.exerciseId, r.best]));
  return personalRecords([log], lookup).filter((r) => old.has(r.exerciseId) && r.best > (old.get(r.exerciseId) ?? 0));
}

export function formatTarget(e: PlanExercise, exercise: Exercise | undefined): string {
  if (!exercise) return '';
  if (exercise.measure === 'time') return `${e.sets} × ${e.reps >= 60 && e.reps % 60 === 0 ? `${e.reps / 60} min` : `${e.reps} s`}`;
  const load = exercise.measure === 'weight' && e.weightKg ? ` at ${e.weightKg} kg` : '';
  return `${e.sets} × ${e.reps}${load}`;
}

export function formatRecord(r: PersonalRecord, exercise: Exercise | undefined): string {
  if (exercise?.measure === 'weight') return `${r.best} kg × ${r.reps}`;
  if (exercise?.measure === 'time') return r.best >= 60 ? `${Math.floor(r.best / 60)} min ${r.best % 60 ? `${r.best % 60} s` : ''}`.trim() : `${r.best} s`;
  return `${r.best} reps`;
}
