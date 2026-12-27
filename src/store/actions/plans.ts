/** Plans written by professionals for their clients. */
import { newId } from '../../data/seed';
import { today } from '../../domain/time';
import type { Database, ID, MealPlan, WorkoutPlan } from '../../domain/types';
import { change } from '../store';
import { audit, nameOf, tell } from './platform';

type Draft<T> = Omit<T, 'id' | 'status' | 'version' | 'createdAt' | 'updatedAt'> & { id?: ID };

/** A person follows one active plan of each type, so a new one replaces the old. */
function retire(plans: Database['workoutPlans'] | Database['mealPlans'], userId: ID, keep: ID) {
  for (const p of Object.values(plans)) if (p.userId === userId && p.id !== keep && p.status === 'active') p.status = 'archived';
}

/** Create or update a workout plan. The client's calendar follows it immediately. */
export function saveWorkoutPlan(draft: Draft<WorkoutPlan>): ID {
  const id = draft.id ?? newId('wp');
  change((db) => {
    const old = db.workoutPlans[id];
    db.workoutPlans[id] = {
      ...draft, id, status: 'active', version: (old?.version ?? 0) + 1, createdAt: old?.createdAt ?? Date.now(), updatedAt: Date.now(),
    };
    retire(db.workoutPlans, draft.userId, id);
    const pro = nameOf(db, draft.proId);
    tell(
      db, draft.userId, old ? 'Workout plan updated' : `New workout plan from ${pro}`,
      old ? `${pro} changed ${draft.name}. Your schedule is up to date.` : `${draft.name}: ${draft.days.length} sessions a week, already in your schedule.`, 'workouts',
    );
    audit(db, draft.proId, `${pro} ${old ? 'updated' : 'assigned'} a workout plan for ${nameOf(db, draft.userId)}`);
  });
  return id;
}

export function saveMealPlan(draft: Draft<MealPlan>): ID {
  const id = draft.id ?? newId('mp');
  change((db) => {
    const old = db.mealPlans[id];
    db.mealPlans[id] = {
      ...draft, id, status: 'active', version: (old?.version ?? 0) + 1, createdAt: old?.createdAt ?? Date.now(), updatedAt: Date.now(),
    };
    retire(db.mealPlans, draft.userId, id);
    // Alternatives picked from an older version may no longer exist.
    const swaps = db.swaps[draft.userId];
    if (swaps) for (const date of Object.keys(swaps)) if (date >= today()) delete swaps[date];
    const pro = nameOf(db, draft.proId);
    tell(
      db, draft.userId, old ? 'Meal plan updated' : `New meal plan from ${pro}`,
      old ? `${pro} changed ${draft.name}.` : `${draft.name}: about ${draft.target.kcal.toLocaleString('en-IN')} kcal a day, already in your schedule.`, 'nutrition',
    );
    audit(db, draft.proId, `${pro} ${old ? 'updated' : 'assigned'} a meal plan for ${nameOf(db, draft.userId)}`);
  });
  return id;
}

export function archivePlan(kind: 'workout' | 'meal', id: ID, by: ID) {
  change((db) => {
    const plan = kind === 'workout' ? db.workoutPlans[id] : db.mealPlans[id];
    plan.status = 'archived';
    tell(db, plan.userId, `${nameOf(db, by)} ended ${plan.name}`, 'It no longer appears in your schedule.', kind === 'workout' ? 'workouts' : 'nutrition');
    audit(db, by, `${nameOf(db, by)} ended ${plan.name} for ${nameOf(db, plan.userId)}`);
  });
}
