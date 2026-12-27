/** Unfinished plans. They live in the store's drafts, so leaving the builder or reloading keeps the work. */
import { go } from '../../app/router';
import { mealDaysFrom, newId, workoutDaysFrom } from '../../data/seed';
import { MEAL_TEMPLATES, WORKOUT_TEMPLATES } from '../../data/templates';
import { SLOTS } from '../../domain/nutrition';
import { today } from '../../domain/time';
import type { ID, Kind, Macros, MealDay, MealPlan, WorkoutPlan } from '../../domain/types';
import { useDraft, useStore } from '../../store/store';

export type WorkoutDraft = Pick<WorkoutPlan, 'name' | 'note' | 'weeks' | 'startDate' | 'days'> & { id?: ID };
export type MealDraft = Pick<MealPlan, 'name' | 'note' | 'target' | 'startDate' | 'days'> & { id?: ID };

/** Plans start today, so earlier days of this week never look missed. */
export const emptyWorkout = (): WorkoutDraft => ({ name: '', note: '', weeks: 8, startDate: today(), days: [] });

export function workoutFromTemplate(id: ID): WorkoutDraft {
  const t = WORKOUT_TEMPLATES.find((x) => x.id === id)!;
  return { name: t.name, note: '', weeks: t.weeks, startDate: today(), days: workoutDaysFrom(id, newId('wd')) };
}

export const workoutFromPlan = ({ id, name, note, weeks, startDate, days }: WorkoutPlan): WorkoutDraft => ({ id, name, note, weeks, startDate, days });

export const emptyMealDay = (label: string, weekdays: number[]): MealDay => ({ id: newId('md'), label, weekdays, meals: SLOTS.map((s) => ({ slot: s.id, items: [], alternatives: [] })) });

export const emptyMeals = (target: Macros): MealDraft => ({ name: '', note: '', target, startDate: today(), days: [emptyMealDay('Every day', [0, 1, 2, 3, 4, 5, 6])] });

export function mealsFromTemplate(id: ID): MealDraft {
  const t = MEAL_TEMPLATES.find((x) => x.id === id)!;
  return { name: t.name, note: '', target: t.target, startDate: today(), days: mealDaysFrom(id, newId('md')) };
}

export const mealsFromPlan = ({ id, name, note, target, startDate, days }: MealPlan): MealDraft => ({ id, name, note, target, startDate, days });

const draftName = (kind: Kind, proId: ID, userId: ID) => `${kind}-plan-${proId}-${userId}`;

export const useWorkoutDraft = (proId: ID, userId: ID, initial: WorkoutDraft) => useDraft<WorkoutDraft>(draftName('trainer', proId, userId), initial);
export const useMealDraft = (proId: ID, userId: ID, initial: MealDraft) => useDraft<MealDraft>(draftName('nutritionist', proId, userId), initial);

/** Open the builder for a client, optionally starting from a template. */
export function openBuilder(kind: Kind, proId: ID, userId: ID, templateId?: ID) {
  if (templateId) {
    const draft = kind === 'trainer' ? workoutFromTemplate(templateId) : mealsFromTemplate(templateId);
    useStore.setState((s) => ({ drafts: { ...s.drafts, [draftName(kind, proId, userId)]: draft } }));
  }
  go(kind === 'trainer' ? `plan-workout-${userId}` : `plan-meals-${userId}`);
}
